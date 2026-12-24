import type { ChangeKind } from "@editor/document/model/change-kind";
import type { DocumentPrimitive, PageId, Point } from "@editor/document/model/primitive";
import { pointAlongTurn } from "@/shared/lib/page-turn";

export interface AddTextPayload {
  pageId: PageId;
  position: Point;
  /** Already wrapped with real text widths; one insert per line. */
  lineList: string[];
  fontSize: number;
  /** Degrees clockwise about `position`; the next lines stack below the first as the text reads. */
  rotation?: number;
}

const LINE_HEIGHT_FACTOR = 1.3;

export const addTextChange: ChangeKind<AddTextPayload> = {
  type: "add-text",
  toPrimitiveList: ({ pageId, position, lineList, fontSize, rotation = 0 }) => {
    const lineHeight = fontSize * LINE_HEIGHT_FACTOR;
    const primitiveList: DocumentPrimitive[] = [];

    for (const [lineIndex, lineText] of lineList.entries()) {
      primitiveList.push({
        kind: "insert-text-object",
        pageId,
        position: pointAlongTurn(position, { x: 0, y: lineIndex * lineHeight }, rotation),
        text: lineText,
        fontSize,
        ...(rotation === 0 ? {} : { rotation }),
      });
    }

    return primitiveList;
  },
};
