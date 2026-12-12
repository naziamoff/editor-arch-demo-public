import type { PageId } from "@editor/document/model/primitive";
import type { Rect } from "@/shared/lib/rect";
import type { HighlightAreaPayload } from "./highlight-area-change";

export const MIN_HIGHLIGHT_AREA_SIZE = 4;

export function buildHighlightAreaPayload(pageId: PageId, rect: Rect, color: string): HighlightAreaPayload | null {
  if (rect.width < MIN_HIGHLIGHT_AREA_SIZE || rect.height < MIN_HIGHLIGHT_AREA_SIZE) {
    return null;
  }

  return { pageId, ...rect, color };
}
