import type { ChangeKind } from "@editor/document/model/change-kind";
import type { ObjectId, PageId } from "@editor/document/model/primitive";

export interface EditTextPayload {
  pageId: PageId;
  objectId: ObjectId;
  text: string;
}

export const editTextChange: ChangeKind<EditTextPayload> = {
  type: "edit-text",
  toPrimitiveList: ({ pageId, objectId, text }) => [
    { kind: "edit-text-object", pageId, objectId, text },
  ],
};
