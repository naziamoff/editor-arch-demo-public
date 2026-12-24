import type { PageId, Point } from "@editor/document/model/primitive";
import type { BoxSize } from "@/shared/lib/page-turn";
import { availableLineWidth, wrapTextToLines, type MeasureWidth } from "@/shared/lib/wrap-text-to-lines";
import type { AddTextPayload } from "./add-text-change";

export interface AddTextDraft {
  position: Point;
  text: string;
  fontSize: number;
  /** Degrees clockwise about `position`: on a turned page, what makes the text read upright as the page is shown. */
  rotation: number;
}

export const DEFAULT_FONT_SIZE = 16;

export function createDraft(position: Point, rotation = 0): AddTextDraft {
  return { position, text: "", fontSize: DEFAULT_FONT_SIZE, rotation };
}

export function buildAddTextPayload(
  pageId: PageId,
  draft: AddTextDraft,
  pageSize: BoxSize,
  measureWidth: MeasureWidth,
): AddTextPayload | null {
  const text = draft.text.trim();

  if (text.length === 0) {
    return null;
  }

  const lineList = wrapTextToLines(text, availableLineWidth(pageSize, draft.position, draft.rotation), measureWidth);

  return { pageId, position: draft.position, lineList, fontSize: draft.fontSize, rotation: draft.rotation };
}
