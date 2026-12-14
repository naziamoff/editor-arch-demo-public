import type { PageText } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import type {
  DocumentPrimitive,
  MarkObject,
  MarkPatch,
  ObjectId,
  PageId,
  PageInfo,
  PageObjectType,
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
  pageIdList: readonly PageId[];
  pageById: Readonly<Record<PageId, PageState>>;
}

/** Gives a new object its id. Not part of the state, so ids are never reused, even after undo. */
export type NewObjectId = (type: PageObjectType) => ObjectId;

/** The document as the file has it: every page with its own text, no marks. */
export function createInitialState(source: PdfSource): DocumentState {
  const pageById: Record<PageId, PageState> = {};

  for (const [pageIndex, page] of source.pageList.entries()) {
    pageById[page.id] = {
      info: { id: page.id, width: page.width, height: page.height },
      textList: page.textRunList.map((run, ordinal) => ({
        id: `pdf-text-${pageIndex + 1}-${ordinal}`,
        type: "text",
        position: run.position,
        text: run.str,
        fontSize: run.fontSize,
        sourceIndex: ordinal,
      })),
      markList: [],
    };
  }

  return { pageIdList: source.pageList.map((page) => page.id), pageById };
}

/** What the writer is asked to show for the page's text. */
export function toPageTextList(page: PageState): PageText[] {
  return page.textList.map(({ sourceIndex, text, fontSize, position }) => ({ sourceIndex, text, fontSize, position }));
}

function pageOf(state: DocumentState, pageId: PageId): PageState {
  const page = state.pageById[pageId];

  if (page === undefined) throw new DocumentError("page-not-found", { message: `document has no page ${pageId}` });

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
  return new DocumentError("object-not-found", { message: `page ${pageId} has no object ${objectId}` });
}

/** The state after one primitive. Pure: the given state is left as it was. */
export function applyPrimitive(state: DocumentState, primitive: DocumentPrimitive, newObjectId: NewObjectId): DocumentState {
  const { pageId } = primitive;

  return withPage(state, pageId, (page) => {
    switch (primitive.kind) {
      case "insert-text-object": {
        const { position, text, fontSize } = primitive;
        const added: DocumentText = { id: newObjectId("text"), type: "text", position, text, fontSize, sourceIndex: null };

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
