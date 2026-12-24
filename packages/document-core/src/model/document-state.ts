import type { PageText } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import type {
  DocumentPrimitive,
  MarkObject,
  MarkPatch,
  ObjectId,
  ObjectPrimitive,
  PageId,
  PageInfo,
  PageObjectType,
  PagePrimitive,
  TextObject,
} from "./primitive";
import { DocumentError } from "./document-error";
import { resizeMark, rotateMark } from "./mark-rule";

/** A text object as the core keeps it: what the editor sees, plus which of the file's runs it came from. */
export interface DocumentText extends TextObject {
  /** Index in the page's `PdfSource` text runs; null for text added in the editor. */
  sourceIndex: number | null;
}

/**
 * One page of the document as it stands. Lists are replaced, never changed in place, so a page or list that a
 * change did not touch is the same object before and after it.
 */
export interface PageState {
  info: PageInfo;
  textList: readonly DocumentText[];
  /** In the order they were added: later marks paint over earlier ones. */
  markList: readonly MarkObject[];
}

/** The whole document as the core keeps it. Undo is going back to an earlier one of these. */
export interface DocumentState {
  /** The document's pages, in order. Only these are the document. */
  pageIdList: readonly PageId[];
  /**
   * Every page the file had, removed ones too: a removed page keeps its text and marks here, so bringing it back is
   * only putting its id back in `pageIdList`, with nothing for the writer to rebuild.
   */
  pageById: Readonly<Record<PageId, PageState>>;
  /** What the exported file asks for to open; null opens it for anyone. */
  password: string | null;
}

/** Gives a new object its id. Not part of the state, so ids are never reused, even after undo. */
export type NewObjectId = (type: PageObjectType) => ObjectId;

/** The document as the file has it: every page with its own text, no marks, and the password it opened with. */
export function createInitialState(source: PdfSource, password?: string): DocumentState {
  const pageById: Record<PageId, PageState> = {};

  for (const [pageIndex, page] of source.pageList.entries()) {
    pageById[page.id] = {
      info: { id: page.id, width: page.width, height: page.height, turn: page.turn },
      textList: page.textRunList.map((run, ordinal) => ({
        id: `pdf-text-${pageIndex + 1}-${ordinal}`,
        type: "text",
        position: run.position,
        text: run.str,
        fontSize: run.fontSize,
        ...(run.rotation === undefined || run.rotation === 0 ? {} : { rotation: run.rotation }),
        sourceIndex: ordinal,
      })),
      markList: [],
    };
  }

  // An empty password opens a file without asking, so there is nothing to ask for again.
  return { pageIdList: source.pageList.map((page) => page.id), pageById, password: password === undefined || password === "" ? null : password };
}

/** What the writer is asked to show for the page's text. */
export function toPageTextList(page: PageState): PageText[] {
  return page.textList.map(({ sourceIndex, text, fontSize, position, rotation }) => ({
    sourceIndex,
    text,
    fontSize,
    position,
    ...(rotation === undefined ? {} : { rotation }),
  }));
}

function pageOf(state: DocumentState, pageId: PageId): PageState {
  const page = state.pageById[pageId];

  if (page === undefined || !state.pageIdList.includes(pageId)) {
    throw new DocumentError("unknown-page", { message: `document has no page ${pageId}` });
  }

  return page;
}

function withPage(state: DocumentState, pageId: PageId, change: (page: PageState) => PageState): DocumentState {
  return { ...state, pageById: { ...state.pageById, [pageId]: change(pageOf(state, pageId)) } };
}

function hasObject(list: readonly { id: ObjectId }[], objectId: ObjectId): boolean {
  return list.some((candidate) => candidate.id === objectId);
}

function replaceObject<O extends { id: ObjectId }>(list: readonly O[], objectId: ObjectId, change: (object: O) => O): O[] {
  return list.map((candidate) => (candidate.id === objectId ? change(candidate) : candidate));
}

function missing(pageId: PageId, objectId: ObjectId): DocumentError {
  return new DocumentError("unknown-object", { message: `page ${pageId} has no object ${objectId}` });
}

function isPagePrimitive(primitive: DocumentPrimitive): primitive is PagePrimitive {
  return primitive.kind === "rotate-page" || primitive.kind === "remove-page" || primitive.kind === "order-pages";
}

function applyPagePrimitive(state: DocumentState, primitive: PagePrimitive): DocumentState {
  switch (primitive.kind) {
    case "rotate-page":
      return withPage(state, primitive.pageId, (page) => ({ ...page, info: { ...page.info, turn: primitive.turn } }));
    case "remove-page": {
      pageOf(state, primitive.pageId);

      if (state.pageIdList.length === 1) {
        throw new DocumentError("last-page", { message: `${primitive.pageId} is the document's only page` });
      }

      return { ...state, pageIdList: state.pageIdList.filter((pageId) => pageId !== primitive.pageId) };
    }
    case "order-pages": {
      const orderSet = new Set(primitive.pageIdList);
      const isSamePages =
        orderSet.size === primitive.pageIdList.length &&
        orderSet.size === state.pageIdList.length &&
        state.pageIdList.every((pageId) => orderSet.has(pageId));

      if (!isSamePages) {
        throw new DocumentError("page-order-mismatch", {
          message: `the new order [${primitive.pageIdList.join(", ")}] is not the document's pages [${state.pageIdList.join(", ")}]`,
          facts: { pageCount: state.pageIdList.length, orderedPageCount: primitive.pageIdList.length },
        });
      }

      return { ...state, pageIdList: [...primitive.pageIdList] };
    }
  }
}

/** The state after one primitive. Pure: the given state is left as it was. */
export function applyPrimitive(state: DocumentState, primitive: DocumentPrimitive, newObjectId: NewObjectId): DocumentState {
  if (primitive.kind === "set-password") {
    if (primitive.password === "") throw new DocumentError("empty-password", { message: "a password cannot be empty" });

    return { ...state, password: primitive.password };
  }

  return isPagePrimitive(primitive) ? applyPagePrimitive(state, primitive) : applyObjectPrimitive(state, primitive, newObjectId);
}

function applyObjectPrimitive(state: DocumentState, primitive: ObjectPrimitive, newObjectId: NewObjectId): DocumentState {
  const { pageId } = primitive;

  return withPage(state, pageId, (page) => {
    switch (primitive.kind) {
      case "insert-text-object": {
        const { position, text, fontSize, rotation } = primitive;
        const added: DocumentText = {
          id: newObjectId("text"),
          type: "text",
          position,
          text,
          fontSize,
          ...(rotation === undefined || rotation % 360 === 0 ? {} : { rotation: ((rotation % 360) + 360) % 360 }),
          sourceIndex: null,
        };

        return { ...page, textList: [...page.textList, added] };
      }
      case "insert-mark-object":
        return { ...page, markList: [...page.markList, { ...primitive.mark, id: newObjectId(primitive.mark.type) } as MarkObject] };
      case "edit-text-object": {
        if (!hasObject(page.textList, primitive.objectId)) throw missing(pageId, primitive.objectId);

        return { ...page, textList: replaceObject(page.textList, primitive.objectId, (text) => ({ ...text, text: primitive.text })) };
      }
      case "patch-mark-object": {
        const mark = page.markList.find((candidate) => candidate.id === primitive.objectId);

        if (mark === undefined) throw missing(pageId, primitive.objectId);
        if (mark.type !== primitive.markType) {
          throw new DocumentError("object-type-mismatch", {
            message: `mark ${primitive.objectId} is a ${mark.type}, not a ${primitive.markType}`,
            facts: { markType: mark.type, expectedMarkType: primitive.markType },
          });
        }

        const patch = primitive.patch as MarkPatch<MarkObject>;

        return { ...page, markList: replaceObject(page.markList, mark.id, (current) => ({ ...current, ...patch }) as MarkObject) };
      }
      case "resize-mark-object": {
        if (!hasObject(page.markList, primitive.objectId)) throw missing(pageId, primitive.objectId);

        return { ...page, markList: replaceObject(page.markList, primitive.objectId, (mark) => resizeMark(mark, primitive.frame)) };
      }
      case "rotate-mark-object": {
        if (!hasObject(page.markList, primitive.objectId)) throw missing(pageId, primitive.objectId);

        return { ...page, markList: replaceObject(page.markList, primitive.objectId, (mark) => rotateMark(mark, primitive.rotation)) };
      }
      case "move-object": {
        const move = <O extends { id: ObjectId; position: unknown }>(object: O): O => ({ ...object, position: primitive.position });

        if (hasObject(page.textList, primitive.objectId)) {
          return { ...page, textList: replaceObject(page.textList, primitive.objectId, move) };
        }
        if (hasObject(page.markList, primitive.objectId)) {
          return { ...page, markList: replaceObject(page.markList, primitive.objectId, move) };
        }

        throw missing(pageId, primitive.objectId);
      }
      case "remove-object": {
        if (hasObject(page.textList, primitive.objectId)) {
          return { ...page, textList: page.textList.filter((text) => text.id !== primitive.objectId) };
        }
        if (hasObject(page.markList, primitive.objectId)) {
          return { ...page, markList: page.markList.filter((mark) => mark.id !== primitive.objectId) };
        }

        throw missing(pageId, primitive.objectId);
      }
    }
  });
}
