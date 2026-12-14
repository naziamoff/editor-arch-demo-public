import type { ChangeKind } from "@editor/document/model/change-kind";
import type { ObjectFrame, ObjectId, PageId } from "@editor/document/model/primitive";

export interface ResizeObjectPayload {
  pageId: PageId;
  objectId: ObjectId;
  frame: ObjectFrame;
}

/** One drag of a handle: one undo step. How the mark scales is the core's. */
export const resizeObjectChange: ChangeKind<ResizeObjectPayload> = {
  type: "resize-object",
  toPrimitiveList: ({ pageId, objectId, frame }) => [{ kind: "resize-mark-object", pageId, objectId, frame }],
};
