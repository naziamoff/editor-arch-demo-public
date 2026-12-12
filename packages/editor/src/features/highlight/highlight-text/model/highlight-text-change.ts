import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId } from "@editor/document/model/primitive";
import type { Rect } from "@/shared/lib/rect";

export interface HighlightTextPayload {
  pageId: PageId;
  rectList: Rect[];
  color: string;
}

/** One selection over several lines is one change, so a single undo removes all of it. */
export const highlightTextChange: ChangeKind<HighlightTextPayload> = {
  type: "highlight-text",
  toPrimitiveList: ({ pageId, rectList, color }) =>
    rectList.map(({ position, width, height }) => ({
      kind: "insert-mark-object",
      pageId,
      mark: { type: "highlight", position, width, height, color },
    })),
};
