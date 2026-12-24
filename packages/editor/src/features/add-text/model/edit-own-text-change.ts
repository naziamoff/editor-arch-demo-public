import type { ChangeKind } from "@editor/document/model/change-kind";
import type { DocumentPrimitive, ObjectId, PageId, Point } from "@editor/document/model/primitive";
import { pointAlongTurn } from "@/shared/lib/page-turn";

export interface EditOwnTextPayload {
  pageId: PageId;
  objectId: ObjectId;
  /** Already wrapped with real text widths: the first line replaces the object, the rest are inserted below. */
  lineList: string[];
  position: Point;
  fontSize: number;
  /** Degrees clockwise about `position`; the next lines stack below the first as the text reads. */
  rotation?: number;
}

const LINE_HEIGHT_FACTOR = 1.3;

export const editOwnTextChange: ChangeKind<EditOwnTextPayload> = {
  type: "edit-own-text",
  toPrimitiveList: ({ pageId, objectId, lineList, position, fontSize, rotation = 0 }) => {
    const lineHeight = fontSize * LINE_HEIGHT_FACTOR;

    if (lineList.length === 0) {
      return [{ kind: "edit-text-object", pageId, objectId, text: "" }];
    }

    const primitiveList: DocumentPrimitive[] = [{ kind: "edit-text-object", pageId, objectId, text: lineList[0] ?? "" }];

    for (let lineIndex = 1; lineIndex < lineList.length; lineIndex++) {
      primitiveList.push({
        kind: "insert-text-object",
        pageId,
        position: pointAlongTurn(position, { x: 0, y: lineIndex * lineHeight }, rotation),
        text: lineList[lineIndex] ?? "",
        fontSize,
        ...(rotation === 0 ? {} : { rotation }),
      });
    }

    return primitiveList;
  },
};
