import type { ChangeKind } from "@editor/document/model/change-kind";
import type { ObjectId, PageId } from "@editor/document/model/primitive";

export interface RotateObjectPayload {
  pageId: PageId;
  objectId: ObjectId;
  /** Degrees, clockwise. */
  rotation: number;
}

/** One drag of the turn handle: one undo step. */
export const rotateObjectChange: ChangeKind<RotateObjectPayload> = {
  type: "rotate-object",
  toPrimitiveList: ({ pageId, objectId, rotation }) => [{ kind: "rotate-mark-object", pageId, objectId, rotation }],
};
