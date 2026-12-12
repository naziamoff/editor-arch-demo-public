import type { ChangeKind } from "@editor/document/model/change-kind";
import type { ObjectId, PageId, Point } from "@editor/document/model/primitive";

export interface MoveObjectPayload {
  pageId: PageId;
  objectId: ObjectId;
  position: Point;
}

export const moveObjectChange: ChangeKind<MoveObjectPayload> = {
  type: "move-object",
  toPrimitiveList: ({ pageId, objectId, position }) => [
    { kind: "move-object", pageId, objectId, position },
  ],
};
