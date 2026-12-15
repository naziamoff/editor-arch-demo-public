import type { DocumentWriter } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import type { ChangeKind } from "./change-kind";
import {
  applyPrimitive,
  createInitialState,
  toPageTextList,
  type DocumentState,
  type DocumentText,
  type NewObjectId,
  type PageState,
} from "./document-state";
import { markBounds, markPaint } from "./mark-rule";
import type { ObjectBounds, ObjectId, PageId, PageInfo, PageObject, TextObject } from "./primitive";

export type { DocumentWriter } from "@editor/engine-contract/document-writer";

export interface PageSnapshot extends PageInfo {
  objectList: PageObject[];
  boundsById: Record<ObjectId, ObjectBounds>;
  /** Text added in the editor, as opposed to text the file had. */
  sessionAddedIdSet: ReadonlySet<ObjectId>;
  /** Increases only when a change rewrote this page's PDF bytes; mark-only changes (highlights, shapes, drawings) leave it alone. */
  contentRevision: number;
}

export interface DocumentSnapshot {
  pageIdList: PageId[];
  pageById: Record<PageId, PageSnapshot>;
  canUndo: boolean;
  canRedo: boolean;
  revision: number;
}

/**
 * `applyChange`, `undo`, `redo` and `exportBytes` run one at a time, in the order they were called: each starts
 * only once the ones before it settled, so it works on the document they left, and a failed one does not hold up
 * the rest.
 */
export interface DocumentSession {
  /**
   * All or nothing: if the writer refuses the change, the document, the file and the history stay as they were.
   * `kind.toPrimitiveList(payload)` runs when the change's turn comes, against the document as it is then.
   */
  applyChange<TPayload>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<void>;
  undo(): Promise<void>;
  redo(): Promise<void>;
  exportBytes(): Promise<Uint8Array>;
  measureInsertTextWidth(pageId: PageId, text: string, fontSize: number): number;
  subscribe(listener: () => void): () => void;
  getSnapshot(): DocumentSnapshot;
  destroy(): void;
}

export interface DocumentSessionAdapters {
  writer: DocumentWriter;
  /** The file as the reader saw it: the document starts from its pages and text. */
  source: PdfSource;
  /**
   * Called with the new bytes whenever a change rewrote some page, before subscribers hear of the change. It runs
   * inside the operation, which waits for it: it must not wait for another operation of this session.
   */
  onBytesChange?(bytes: Uint8Array): void | Promise<void>;
  /** In development an operation asked from inside another (see `createDocumentSession`) rejects at once. */
  isDev?: boolean;
}

function toTextObject({ sourceIndex: _sourceIndex, ...text }: DocumentText): TextObject {
  return text;
}

function readPage(writer: DocumentWriter, page: PageState, contentRevision: number): PageSnapshot {
  const pageId = page.info.id;
  // Text edited down to nothing stays in the state (the writer still has to clear it from the page) but is not shown.
  const visibleTextList = page.textList.filter((text) => text.text.trim().length > 0);
  const boundsById: Record<ObjectId, ObjectBounds> = {};

  for (const mark of page.markList) boundsById[mark.id] = markBounds(mark);
  for (const text of visibleTextList) {
    const { sourceIndex, position, fontSize } = text;

    boundsById[text.id] = writer.measureText(pageId, { sourceIndex, text: text.text, fontSize, position });
  }

  return {
    ...page.info,
    // Marks first: text is drawn above them, as the page shows it.
    objectList: [...page.markList, ...visibleTextList.map(toTextObject)],
    boundsById,
    sessionAddedIdSet: new Set(visibleTextList.filter((text) => text.sourceIndex === null).map((text) => text.id)),
    contentRevision,
  };
}

/** Pages whose text differs between the two states: only these need the writer. */
function textChangedPageIdList(from: DocumentState, to: DocumentState): PageId[] {
  return to.pageIdList.filter((pageId) => from.pageById[pageId]?.textList !== to.pageById[pageId]?.textList);
}

function pageStateOf(state: DocumentState, pageId: PageId): PageState {
  const page = state.pageById[pageId];

  if (page === undefined) throw new Error(`document has no page ${pageId}`);

  return page;
}

/**
 * The core keeps the document (pages, text, marks) as immutable state, and the history as the states before each
 * change. A change, an undo and a redo are all the same move: to another state. The writer only rebuilds the pages
 * whose text differs; marks reach it as paint on export.
 */
export function createDocumentSession({ writer, source, onBytesChange, isDev = false }: DocumentSessionAdapters): DocumentSession {
  const listenerSet = new Set<() => void>();
  const undoStack: DocumentState[] = [];
  const redoStack: DocumentState[] = [];
  let nextObjectNumber = 1;
  const newObjectId: NewObjectId = (type) => `${type}-${nextObjectNumber++}`;
  let state = createInitialState(source);

  let snapshot: DocumentSnapshot = {
    pageIdList: [...state.pageIdList],
    pageById: Object.fromEntries(state.pageIdList.map((pageId) => [pageId, readPage(writer, pageStateOf(state, pageId), 0)])),
    canUndo: false,
    canRedo: false,
    revision: 0,
  };

  /**
   * The operations run one at a time: each reads the state when its turn comes, and the writer, which is not made
   * for overlapping calls on one document, only ever has one of them. A failed operation rejects for its caller and
   * the next one goes on.
   *
   * Rule: an operation must never wait for another operation of the same session. The one waited for is queued
   * behind the one waiting, so neither ever settles. Code the session calls while an operation runs
   * (`onBytesChange`, subscribers) may at most start an operation without waiting for it; in development, even that
   * rejects, since it is almost always a mistake. Only the synchronous part of those calls is checked.
   */
  let tail: Promise<unknown> = Promise.resolve();
  let callOutDepth = 0;

  const enqueue = <T,>(task: () => Promise<T>): Promise<T> => {
    if (isDev && callOutDepth > 0) {
      return Promise.reject(new Error("a document session operation was queued from inside another (onBytesChange or a subscriber): if that one waits for it, neither settles"));
    }

    const run = tail.then(task);

    tail = run.catch(() => undefined);

    return run;
  };

  /** Calls code outside the session from inside an operation, so `enqueue` can tell it is there. */
  const callOut = <T,>(call: () => T): T => {
    callOutDepth += 1;

    try {
      return call();
    } finally {
      callOutDepth -= 1;
    }
  };

  const publish = (previous: DocumentState, renderedPageIdSet: ReadonlySet<PageId>) => {
    const pageById = { ...snapshot.pageById };

    for (const pageId of state.pageIdList) {
      const page = pageStateOf(state, pageId);
      const currentPage = snapshot.pageById[pageId];

      if (page === previous.pageById[pageId] || currentPage === undefined) continue;

      pageById[pageId] = readPage(writer, page, currentPage.contentRevision + (renderedPageIdSet.has(pageId) ? 1 : 0));
    }

    snapshot = {
      pageIdList: snapshot.pageIdList,
      pageById,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      revision: snapshot.revision + 1,
    };
    callOut(() => listenerSet.forEach((listener) => listener()));
  };

  const renderPages = async (from: DocumentState, pageIdList: readonly PageId[]) => {
    for (const pageId of pageIdList) await writer.renderPageText(pageId, toPageTextList(pageStateOf(from, pageId)));
  };

  /**
   * Makes `next` the document. The writer rebuilds the pages whose text differs; if it refuses one, the pages it
   * already rebuilt go back to the current state and nothing else changes. `recordHistory` runs only on success.
   */
  const moveTo = async (next: DocumentState, recordHistory: () => void) => {
    const current = state;
    const pageIdList = textChangedPageIdList(current, next);
    const renderedPageIdList: PageId[] = [];

    try {
      for (const pageId of pageIdList) {
        await renderPages(next, [pageId]);
        renderedPageIdList.push(pageId);
      }
    } catch (cause) {
      // The writer rendered these exactly so a moment ago; if it cannot now, the cause above is still the one to report.
      await renderPages(current, renderedPageIdList).catch(() => undefined);
      throw cause;
    }

    state = next;
    recordHistory();

    // Must settle before publish(): subscribers (e.g. the page canvas) read the new bytes on the new revision.
    if (pageIdList.length > 0) await callOut(() => onBytesChange?.(writer.getBytes()));

    publish(current, new Set(pageIdList));
  };

  // Every operation reads `state` inside its task, when its turn comes, not when it was called.
  return {
    applyChange: (kind, payload) =>
      enqueue(async () => {
        const previous = state;
        const next = kind
          .toPrimitiveList(payload)
          .reduce((partial, primitive) => applyPrimitive(partial, primitive, newObjectId), previous);

        await moveTo(next, () => {
          undoStack.push(previous);
          redoStack.length = 0;
        });
      }),
    undo: () =>
      enqueue(async () => {
        const target = undoStack.at(-1);
        const current = state;

        if (target === undefined) return;

        // Off the stack only once the move succeeded, so a refused undo can be tried again.
        await moveTo(target, () => {
          undoStack.pop();
          redoStack.push(current);
        });
      }),
    redo: () =>
      enqueue(async () => {
        const target = redoStack.at(-1);
        const current = state;

        if (target === undefined) return;

        await moveTo(target, () => {
          redoStack.pop();
          undoStack.push(current);
        });
      }),
    exportBytes: () =>
      enqueue(() =>
        writer.save(
          Object.fromEntries(
            state.pageIdList.flatMap((pageId) => {
              const markList = pageStateOf(state, pageId).markList;

              return markList.length === 0 ? [] : [[pageId, markList.flatMap(markPaint)]];
            }),
          ),
        ),
      ),
    measureInsertTextWidth: (pageId, text, fontSize) =>
      writer.measureText(pageId, { sourceIndex: null, text, fontSize, position: { x: 0, y: 0 } }).width,
    subscribe: (listener) => {
      listenerSet.add(listener);

      return () => {
        listenerSet.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    destroy: () => {
      listenerSet.clear();
      writer.close();
    },
  };
}
