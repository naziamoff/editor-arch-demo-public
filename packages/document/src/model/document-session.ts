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

export interface DocumentSession {
  /** All or nothing: if the writer refuses the change, the document, the file and the history stay as they were. */
  applyChange<TPayload>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<void>;
  undo(): Promise<void>;
  redo(): Promise<void>;
  exportBytes(): Promise<Uint8Array>;
  /** How wide `text` would be as new text on the page: asks the writer, which may run off the main thread. */
  measureInsertTextWidth(pageId: PageId, text: string, fontSize: number): Promise<number>;
  subscribe(listener: () => void): () => void;
  getSnapshot(): DocumentSnapshot;
  destroy(): void;
}

export interface DocumentSessionAdapters {
  writer: DocumentWriter;
  /** The file as the reader saw it: the document starts from its pages and text. */
  source: PdfSource;
  /** Called with the new bytes whenever a change rewrote some page, before subscribers hear of the change. */
  onBytesChange?(bytes: Uint8Array): void | Promise<void>;
}

function toTextObject({ sourceIndex: _sourceIndex, ...text }: DocumentText): TextObject {
  return text;
}

/**
 * The box of each text, for every text list the writer set or the file came with. Keyed by the list itself: lists
 * are never changed in place, so a page whose text did not change keeps the boxes it had, with no writer call.
 */
type TextBoundsByList = WeakMap<readonly DocumentText[], ReadonlyMap<ObjectId, ObjectBounds>>;

/** The file's own runs before any change: the reader measured them, so they take the boxes it gave. */
function recordSourceBounds(boundsByList: TextBoundsByList, state: DocumentState, source: PdfSource): void {
  for (const [pageIndex, pageId] of state.pageIdList.entries()) {
    const runList = source.pageList[pageIndex]?.textRunList ?? [];
    const textList = pageStateOf(state, pageId).textList;

    boundsByList.set(
      textList,
      new Map(textList.map((text) => {
        const run = text.sourceIndex === null ? undefined : runList[text.sourceIndex];

        return [text.id, { width: run?.width ?? 0, height: run?.height ?? 0 }];
      })),
    );
  }
}

function readPage(boundsByList: TextBoundsByList, page: PageState, contentRevision: number): PageSnapshot {
  // Text edited down to nothing stays in the state (the writer still has to clear it from the page) but is not shown.
  const visibleTextList = page.textList.filter((text) => text.text.trim().length > 0);
  const textBoundsById = boundsByList.get(page.textList);
  const boundsById: Record<ObjectId, ObjectBounds> = {};

  if (textBoundsById === undefined) throw new Error(`no text boxes for page ${page.info.id}: the writer never set its text`);

  for (const mark of page.markList) boundsById[mark.id] = markBounds(mark);
  for (const text of visibleTextList) {
    const bounds = textBoundsById.get(text.id);

    if (bounds !== undefined) boundsById[text.id] = bounds;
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
export function createDocumentSession({ writer, source, onBytesChange }: DocumentSessionAdapters): DocumentSession {
  const listenerSet = new Set<() => void>();
  const undoStack: DocumentState[] = [];
  const redoStack: DocumentState[] = [];
  let nextObjectNumber = 1;
  const newObjectId: NewObjectId = (type) => `${type}-${nextObjectNumber++}`;
  let state = createInitialState(source);
  const boundsByList: TextBoundsByList = new WeakMap();

  recordSourceBounds(boundsByList, state, source);

  let snapshot: DocumentSnapshot = {
    pageIdList: [...state.pageIdList],
    pageById: Object.fromEntries(state.pageIdList.map((pageId) => [pageId, readPage(boundsByList, pageStateOf(state, pageId), 0)])),
    canUndo: false,
    canRedo: false,
    revision: 0,
  };

  const publish = (previous: DocumentState, renderedPageIdSet: ReadonlySet<PageId>) => {
    const pageById = { ...snapshot.pageById };

    for (const pageId of state.pageIdList) {
      const page = pageStateOf(state, pageId);
      const currentPage = snapshot.pageById[pageId];

      if (page === previous.pageById[pageId] || currentPage === undefined) continue;

      pageById[pageId] = readPage(boundsByList, page, currentPage.contentRevision + (renderedPageIdSet.has(pageId) ? 1 : 0));
    }

    snapshot = {
      pageIdList: snapshot.pageIdList,
      pageById,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      revision: snapshot.revision + 1,
    };
    listenerSet.forEach((listener) => listener());
  };

  const renderPages = async (from: DocumentState, pageIdList: readonly PageId[]) => {
    for (const pageId of pageIdList) {
      const textList = pageStateOf(from, pageId).textList;
      const boundsList = await writer.renderPageText(pageId, toPageTextList(pageStateOf(from, pageId)));

      boundsByList.set(
        textList,
        new Map(textList.map((text, index) => [text.id, boundsList[index] ?? { width: 0, height: 0 }])),
      );
    }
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
    if (pageIdList.length > 0) await onBytesChange?.(writer.getBytes());

    publish(current, new Set(pageIdList));
  };

  return {
    applyChange: async (kind, payload) => {
      const previous = state;
      const next = kind
        .toPrimitiveList(payload)
        .reduce((partial, primitive) => applyPrimitive(partial, primitive, newObjectId), previous);

      await moveTo(next, () => {
        undoStack.push(previous);
        redoStack.length = 0;
      });
    },
    undo: async () => {
      const target = undoStack.at(-1);
      const current = state;

      if (target === undefined) return;

      // Off the stack only once the move succeeded, so a refused undo can be tried again.
      await moveTo(target, () => {
        undoStack.pop();
        redoStack.push(current);
      });
    },
    redo: async () => {
      const target = redoStack.at(-1);
      const current = state;

      if (target === undefined) return;

      await moveTo(target, () => {
        redoStack.pop();
        undoStack.push(current);
      });
    },
    exportBytes: () =>
      writer.save(
        Object.fromEntries(
          state.pageIdList.flatMap((pageId) => {
            const markList = pageStateOf(state, pageId).markList;

            return markList.length === 0 ? [] : [[pageId, markList.flatMap(markPaint)]];
          }),
        ),
      ),
    measureInsertTextWidth: async (pageId, text, fontSize) =>
      (await writer.measureText(pageId, { sourceIndex: null, text, fontSize, position: { x: 0, y: 0 } })).width,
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
