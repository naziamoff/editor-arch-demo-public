import type { ChangeKind } from "@editor/document/model/change-kind";
import type { ObjectId, PageId, ShapeFields, ShapePatch } from "@editor/document/model/primitive";

export interface InsertShapePayload {
  pageId: PageId;
  shape: ShapeFields;
}

export const insertShapeChange: ChangeKind<InsertShapePayload> = {
  type: "insert-shape",
  toPrimitiveList: ({ pageId, shape }) => [
    { kind: "insert-mark-object", pageId, mark: { type: "shape", ...shape } },
  ],
};

export interface RestyleShapePayload {
  pageId: PageId;
  objectId: ObjectId;
  patch: ShapePatch;
}

export const restyleShapeChange: ChangeKind<RestyleShapePayload> = {
  type: "restyle-shape",
  toPrimitiveList: ({ pageId, objectId, patch }) => [
    { kind: "patch-mark-object", pageId, objectId, markType: "shape", patch },
  ],
};
