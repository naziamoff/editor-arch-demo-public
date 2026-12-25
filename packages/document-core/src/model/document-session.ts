import type { DocumentWriter, ExportPage, FormField, FormFieldsByPageId, PaintByPageId } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import type { ChangeKind } from "./change-kind";
import { DocumentError } from "./document-error";
import {
  applyPrimitive,
  createInitialState,
  toPageTextList,
  type DocumentState,
  type DocumentText,
  type NewObjectId,
  type PageState,
} from "./document-state";
import { takeUniqueName } from "./form-field-name";
import { markBounds, markFormFields, markPaint } from "./mark-rule";
import { createOperationQueue } from "./operation-queue";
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
  /** The document's pages, in order. */
  pageIdList: PageId[];
  /** Pages by id. May also hold pages removed from the document: read the document's pages from `pageIdList`. */
  pageById: Record<PageId, PageSnapshot>;
  /** The exported file asks for a password to open. The password itself stays in the core. */
  asksForPassword: boolean;
  canUndo: boolean;
  canRedo: boolean;
  revision: number;
}

export interface DocumentSession {
  /**
   * Hands the session a change as one undoable step. The session works out the next document, brings the file in line
   * with it and only then takes it. All or nothing: if any step refuses, the document, the file and the history stay
   * as they were, and the call rejects.
   *
   * Changes, undo and redo may overlap: each takes its turn, in the order they were asked for. Only a change that
   * needs no writer (marks, pages, the password) goes in ahead of text changes still being written, when the document
   * comes out the same either way. The history keeps the order they were confirmed in.
   */
  submitChange<TPayload>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<void>;
  undo(): Promise<void>;
  redo(): Promise<void>;
  /** The file at one moment of the document, with everything asked for before this call. */
  exportBytes(): Promise<Uint8Array>;
  measureInsertTextWidth(pageId: PageId, text: string, fontSize: number): number;
  subscribe(listener: () => void): () => void;
  getSnapshot(): DocumentSnapshot;
  /**
   * Closes the writer. Whatever still waits or runs rejects with `session-closed`, except an export the writer is
   * already saving. Afterwards a change, an undo and a redo do nothing.
   */
  destroy(): void;
}

export interface DocumentSessionAdapters {
  writer: DocumentWriter;
  /** The file as the reader saw it: the document starts from its pages and text. */
  source: PdfSource;
  /**
   * The password the file was locked with when it opened (the reader got it decrypted): the document starts with it,
   * so the export is locked again unless it is taken off. None for a file that opened without one.
   */
  openedWithPassword?: string;
  /**
   * Called with the new bytes whenever a change rewrote some page, before the change is kept. If it fails, the
   * change is refused as a whole: the writer goes back to the current pages and the history stays as it was.
   */
  onBytesChange?(bytes: Uint8Array): void | Promise<void>;
  /**
   * Hears that a refused change could not be rolled back: the writer failed to put the pages back, so they may no
   * longer match the document. The change itself already rejects with its own cause, and a call cannot reject
   * twice, so this is the only way the second failure gets out.
   */
  onRollbackFailed?(error: DocumentError): void;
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

  if (page === undefined) throw new DocumentError("unknown-page", { message: `document has no page ${pageId}` });

  return page;
}

/** What the writer paints on export: each page's marks, in their order. */
function paintOf(state: DocumentState): PaintByPageId {
  return Object.fromEntries(
    state.pageIdList.flatMap((pageId) => {
      const markList = pageStateOf(state, pageId).markList;

      return markList.length === 0 ? [] : [[pageId, markList.flatMap(markPaint)]];
    }),
  );
}

/** The pages the exported file has: the document's own, in its order and turn. */
function exportPageListOf(state: DocumentState): ExportPage[] {
  return state.pageIdList.map((pageId) => ({ pageId, turn: pageStateOf(state, pageId).info.turn }));
}

/** The fields the form gets on export, page by page, their names unique across the whole file. */
function formFieldsOf(state: DocumentState): FormFieldsByPageId {
  const fieldListByPage = state.pageIdList.map((pageId) => [pageId, pageStateOf(state, pageId).markList.flatMap(markFormFields)] as const);
  const allFieldList = fieldListByPage.flatMap(([, fieldList]) => fieldList);
  // A radio group is one field: its buttons take one name, and the group is required when any of them says so.
  const requiredGroupSet = new Set(allFieldList.flatMap((field) => (field.kind === "radio" && field.required ? [field.name] : [])));
  const takenNameSet = new Set<string>();
  const groupNameByName = new Map<string, string>();
  const takenOptionSetByGroup = new Map<string, Set<string>>();

  const named = (field: FormField): FormField => {
    if (field.kind !== "radio") return { ...field, name: takeUniqueName(field.name, takenNameSet) };

    const groupName = groupNameByName.get(field.name) ?? takeUniqueName(field.name, takenNameSet);
    const takenOptionSet = takenOptionSetByGroup.get(groupName) ?? new Set<string>();

    groupNameByName.set(field.name, groupName);
    takenOptionSetByGroup.set(groupName, takenOptionSet);

    return { ...field, name: groupName, option: takeUniqueName(field.option, takenOptionSet), required: requiredGroupSet.has(field.name) };
  };

  return Object.fromEntries(
    fieldListByPage.flatMap(([pageId, fieldList]) => (fieldList.length === 0 ? [] : [[pageId, fieldList.map(named)]])),
  );
}

/** Whether two states are the same but for the text on their pages. */
function differOnlyInText(from: DocumentState, to: DocumentState): boolean {
  return (
    from.pageIdList === to.pageIdList &&
    from.password === to.password &&
    Object.entries(to.pageById).every(([pageId, page]) => {
      const before = from.pageById[pageId];

      return before?.info === page.info && before.markList === page.markList;
    })
  );
}

/** The document an operation leads to, laid over the one it is given, which stays as it was. */
type ComputeNextState = (current: DocumentState) => DocumentState;

/** A change, an undo or a redo whose promise has not settled. */
interface UnfinishedOperation {
  /**
   * The change, for trying whether it still works out after one let in ahead of it. Null when nothing may go ahead:
   * what an undo takes back depends on what was confirmed before it, and a change already confirmed has to report
   * back before any confirmed later. A change asked for in that instant, by a listener say, takes its turn.
   */
  computeNextState: ComputeNextState | null;
}

/** The change's primitives, applied in order. Asked again about the same document it gives the same one, ids included. */
function toComputeNextState<TPayload>(kind: ChangeKind<TPayload>, payload: TPayload, newObjectId: NewObjectId): ComputeNextState {
  const primitiveList = kind.toPrimitiveList(payload);
  let last: { current: DocumentState; next: DocumentState } | null = null;

  return (current) => {
    if (last?.current !== current) {
      last = { current, next: primitiveList.reduce((partial, primitive) => applyPrimitive(partial, primitive, newObjectId), current) };
    }

    return last.next;
  };
}

/**
 * The core keeps the document (pages, text, marks, the password) as immutable state, and the history as the states before each
 * change. A change, an undo and a redo are all the same move: to another state. The writer only rebuilds the pages
 * whose text differs; marks reach it as paint and form fields on export.
 *
 * Moves that overlap take turns, so the writer never works on two at once. A change that needs no writer may go in
 * while a text change waits for it; the text change is then laid over the document it finds.
 */
export function createDocumentSession({
  writer,
  source,
  openedWithPassword,
  onBytesChange,
  onRollbackFailed,
}: DocumentSessionAdapters): DocumentSession {
  const listenerSet = new Set<() => void>();
  const undoStack: DocumentState[] = [];
  const redoStack: DocumentState[] = [];
  let nextObjectNumber = 1;
  const newObjectId: NewObjectId = (type) => `${type}-${nextObjectNumber++}`;
  let state = createInitialState(source, openedWithPassword);
  const queue = createOperationQueue();
  /** In the order asked for. Each goes off the list in the step that settles it. */
  const unfinishedList: UnfinishedOperation[] = [];
  let isClosed = false;

  const sessionClosed = () => new DocumentError("session-closed", { message: "the document session was destroyed" });

  /** The way to the writer for everything that may run after `destroy`: a closed writer is not called. */
  const openWriter = (): DocumentWriter => {
    if (isClosed) throw sessionClosed();

    return writer;
  };

  let snapshot: DocumentSnapshot = {
    pageIdList: [...state.pageIdList],
    pageById: Object.fromEntries(state.pageIdList.map((pageId) => [pageId, readPage(writer, pageStateOf(state, pageId), 0)])),
    asksForPassword: state.password !== null,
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

      pageById[pageId] = readPage(writer, page, currentPage.contentRevision + (renderedPageIdSet.has(pageId) ? 1 : 0));
    }

    snapshot = {
      // The same list while the order holds, so whoever reads only the page list does not redraw on every change.
      pageIdList: previous.pageIdList === state.pageIdList ? snapshot.pageIdList : [...state.pageIdList],
      pageById,
      asksForPassword: state.password !== null,
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      revision: snapshot.revision + 1,
    };
    listenerSet.forEach((listener) => listener());
  };

  const renderPages = async (from: DocumentState, pageIdList: readonly PageId[]) => {
    for (const pageId of pageIdList) await openWriter().renderPageText(pageId, toPageTextList(pageStateOf(from, pageId)));
  };

  /** Hands the writer's new bytes on; an async function, so a listener that throws rejects instead. */
  const handOnBytes = async () => {
    await onBytesChange?.(openWriter().getBytes());
  };

  /**
   * Puts the pages back as `to` has them. The refused change still rejects with its own cause, so a failure here
   * goes to `onRollbackFailed` instead: nobody is waiting on it, and without it it would leave no trace.
   */
  const rollBack = (to: DocumentState, pageIdList: readonly PageId[]) =>
    renderPages(to, pageIdList).catch((cause: unknown) => {
      // Closed meanwhile: there are no pages left to put back.
      if (isClosed) return;

      onRollbackFailed?.(new DocumentError("rollback-failed", { facts: { pageCount: pageIdList.length }, cause }));
    });

  /** `recordHistory` is given the document as it was right before. */
  const takeState = (next: DocumentState, renderedPageIdList: readonly PageId[], recordHistory: (previous: DocumentState) => void) => {
    const previous = state;

    state = next;
    recordHistory(previous);
    publish(previous, new Set(renderedPageIdList));
  };

  /**
   * Makes what `computeNextState` leads to the document. The writer rebuilds the pages whose text differs and the new
   * bytes go to `onBytesChange`; if either fails, the pages already rebuilt go back to the current state and nothing
   * else changes. `recordHistory` runs only on success, so the history never holds a change the file does not have.
   */
  const transitionDocument = async (computeNextState: ComputeNextState, recordHistory: (previous: DocumentState) => void) => {
    const planned = computeNextState(state);
    const pageIdList = textChangedPageIdList(state, planned);
    const renderedPageIdList: PageId[] = [];

    try {
      for (const pageId of pageIdList) {
        await renderPages(planned, [pageId]).catch((cause: unknown) => {
          throw new DocumentError("page-rebuild-failed", {
            message: `the writer could not rebuild ${pageId}`,
            facts: { pageIndex: planned.pageIdList.indexOf(pageId) },
            cause,
          });
        });
        renderedPageIdList.push(pageId);
      }

      // Must settle before publish(): subscribers (e.g. the page canvas) read the new bytes on the new revision.
      if (pageIdList.length > 0) {
        await handOnBytes().catch((cause: unknown) => {
          throw new DocumentError("bytes-refresh-failed", { facts: { pageCount: pageIdList.length }, cause });
        });
      }
    } catch (error) {
      await rollBack(state, renderedPageIdList);
      throw error;
    }

    if (isClosed) throw sessionClosed();

    // Worked out again: marks and pages may have changed while the writer was at work. The text it set cannot have.
    takeState(computeNextState(state), pageIdList, recordHistory);
  };

  const recordChange = (previous: DocumentState) => {
    undoStack.push(previous);
    redoStack.length = 0;
  };

  /**
   * The document with a change laid in ahead of the unfinished ones, or null when it has to take its turn: it needs
   * the writer, or going first could change what it or they come to.
   */
  const computeAheadOfUnfinished = (computeNextState: ComputeNextState): DocumentState | null => {
    try {
      const next = computeNextState(state);

      if (textChangedPageIdList(state, next).length > 0) return null;

      let replayed = next;

      for (const unfinished of unfinishedList) {
        if (unfinished.computeNextState === null) return null;

        const before = replayed;

        replayed = unfinished.computeNextState(before);

        if (!differOnlyInText(before, replayed)) return null;
      }

      return next;
    } catch (error) {
      if (unfinishedList.length === 0) throw error;

      // Refused in this order, by itself or by an unfinished change: its own turn decides.
      return null;
    }
  };

  /** One step back or forward: the document last put on `fromStack`, the current one going on `toStack`. */
  const stepHistory = async (fromStack: DocumentState[], toStack: DocumentState[]) => {
    if (isClosed) return;

    unfinishedList.push({ computeNextState: null });

    try {
      await queue.run(async () => {
        const target = fromStack.at(-1);

        if (target === undefined) return;

        // Off the stack only once the move succeeded, so a refused step can be tried again.
        await transitionDocument(
          () => target,
          (previous) => {
            fromStack.pop();
            toStack.push(previous);
          },
        );
      });
    } finally {
      unfinishedList.shift();
    }
  };

  return {
    submitChange: async (kind, payload) => {
      if (isClosed) return;

      const computeNextState = toComputeNextState(kind, payload, newObjectId);
      const ahead = computeAheadOfUnfinished(computeNextState);

      if (ahead !== null) {
        takeState(ahead, [], recordChange);

        return;
      }

      const unfinished: UnfinishedOperation = { computeNextState };

      unfinishedList.push(unfinished);

      try {
        await queue.run(() =>
          transitionDocument(computeNextState, (previous) => {
            unfinished.computeNextState = null;
            recordChange(previous);
          }),
        );
      } finally {
        unfinishedList.shift();
      }
    },
    undo: () => stepHistory(undoStack, redoStack),
    redo: () => stepHistory(redoStack, undoStack),
    exportBytes: () =>
      new Promise((resolve, reject) => {
        // The turn is over once `save` is called, for it takes the file as it stands then: what comes next does not wait
        // for the saving, and closing does not cut it off.
        queue
          .run(async () => resolve(openWriter().save(paintOf(state), formFieldsOf(state), exportPageListOf(state), state.password)))
          .catch(reject);
      }),
    measureInsertTextWidth: (pageId, text, fontSize) =>
      openWriter().measureText(pageId, { sourceIndex: null, text, fontSize, position: { x: 0, y: 0 } }).width,
    subscribe: (listener) => {
      listenerSet.add(listener);

      return () => {
        listenerSet.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    destroy: () => {
      if (isClosed) return;

      isClosed = true;
      listenerSet.clear();
      queue.stop(sessionClosed());
      writer.close();
    },
  };
}
