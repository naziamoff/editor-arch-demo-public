import type { ChangeKind } from "@editor/document/model/change-kind";
import type { InkFields, InkPatch, ObjectId, PageId } from "@editor/document/model/primitive";

export interface InsertInkPayload {
  pageId: PageId;
  ink: InkFields;
}

export const insertInkChange: ChangeKind<InsertInkPayload> = {
  type: "insert-ink",
  toPrimitiveList: ({ pageId, ink }) => [{ kind: "insert-mark-object", pageId, mark: { type: "ink", ...ink } }],
};

export interface InkTarget {
  pageId: PageId;
  objectId: ObjectId;
}

/** The eraser removes one whole stroke per step, so undo brings strokes back one at a time. */
export const eraseInkChange: ChangeKind<InkTarget> = {
  type: "erase-ink",
  toPrimitiveList: ({ pageId, objectId }) => [{ kind: "remove-object", pageId, objectId }],
};

export interface RestyleInkPayload extends InkTarget {
  patch: InkPatch;
}

export const restyleInkChange: ChangeKind<RestyleInkPayload> = {
  type: "restyle-ink",
  toPrimitiveList: ({ pageId, objectId, patch }) => [
    { kind: "patch-mark-object", pageId, objectId, markType: "ink", patch },
  ],
};
