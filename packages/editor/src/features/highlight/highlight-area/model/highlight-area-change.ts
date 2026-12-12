import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId, Point } from "@editor/document/model/primitive";

export interface HighlightAreaPayload {
  pageId: PageId;
  position: Point;
  width: number;
  height: number;
  color: string;
}

export const highlightAreaChange: ChangeKind<HighlightAreaPayload> = {
  type: "highlight-area",
  toPrimitiveList: ({ pageId, position, width, height, color }) => [
    { kind: "insert-mark-object", pageId, mark: { type: "highlight", position, width, height, color } },
  ],
};
