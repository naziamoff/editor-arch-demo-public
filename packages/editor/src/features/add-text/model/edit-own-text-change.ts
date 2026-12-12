import type { ChangeKind } from "@editor/document/model/change-kind";
import type { DocumentPrimitive, ObjectId, PageId, Point } from "@editor/document/model/primitive";

export interface EditOwnTextPayload {
  pageId: PageId;
  objectId: ObjectId;
  /** Already wrapped with real text widths: the first line replaces the object, the rest are inserted below. */
  lineList: string[];
  position: Point;
  fontSize: number;
}

const LINE_HEIGHT_FACTOR = 1.3;

export const editOwnTextChange: ChangeKind<EditOwnTextPayload> = {
  type: "edit-own-text",
  toPrimitiveList: ({ pageId, objectId, lineList, position, fontSize }) => {
    const lineHeight = fontSize * LINE_HEIGHT_FACTOR;

    if (lineList.length === 0) {
      return [{ kind: "edit-text-object", pageId, objectId, text: "" }];
    }

    const primitiveList: DocumentPrimitive[] = [{ kind: "edit-text-object", pageId, objectId, text: lineList[0] ?? "" }];

    for (let lineIndex = 1; lineIndex < lineList.length; lineIndex++) {
      primitiveList.push({
        kind: "insert-text-object",
        pageId,
        position: { x: position.x, y: position.y + lineIndex * lineHeight },
        text: lineList[lineIndex] ?? "",
        fontSize,
      });
    }

    return primitiveList;
  },
};
