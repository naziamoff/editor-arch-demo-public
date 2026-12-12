import type { ChangeKind } from "@editor/document/model/change-kind";
import type { ObjectId, PageId } from "@editor/document/model/primitive";

export interface DeleteObjectPayload {
  pageId: PageId;
  objectId: ObjectId;
}

export const deleteObjectChange: ChangeKind<DeleteObjectPayload> = {
  type: "delete-object",
  toPrimitiveList: ({ pageId, objectId }) => [{ kind: "remove-object", pageId, objectId }],
};
