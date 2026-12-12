import type { ChangeKind } from "@editor/document/model/change-kind";
import type { DocumentPrimitive, PageId, Point } from "@editor/document/model/primitive";

export interface AddTextPayload {
  pageId: PageId;
  position: Point;
  /** Already wrapped with real text widths; one insert per line. */
  lineList: string[];
  fontSize: number;
}

const LINE_HEIGHT_FACTOR = 1.3;

export const addTextChange: ChangeKind<AddTextPayload> = {
  type: "add-text",
  toPrimitiveList: ({ pageId, position, lineList, fontSize }) => {
    const lineHeight = fontSize * LINE_HEIGHT_FACTOR;
    const primitiveList: DocumentPrimitive[] = [];

    for (const [lineIndex, lineText] of lineList.entries()) {
      primitiveList.push({
        kind: "insert-text-object",
        pageId,
        position: { x: position.x, y: position.y + lineIndex * lineHeight },
        text: lineText,
        fontSize,
      });
    }

    return primitiveList;
  },
};
