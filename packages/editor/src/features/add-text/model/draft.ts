import type { PageId, Point } from "@editor/document/model/primitive";
import { availableLineWidth, wrapTextToLines, type MeasureWidth } from "@/shared/lib/wrap-text-to-lines";
import type { AddTextPayload } from "./add-text-change";

export interface AddTextDraft {
  position: Point;
  text: string;
  fontSize: number;
}

export const DEFAULT_FONT_SIZE = 16;

export function createDraft(position: Point): AddTextDraft {
  return { position, text: "", fontSize: DEFAULT_FONT_SIZE };
}

export function buildAddTextPayload(
  pageId: PageId,
  draft: AddTextDraft,
  pageWidth: number,
  measureWidth: MeasureWidth,
): AddTextPayload | null {
  const text = draft.text.trim();

  if (text.length === 0) {
    return null;
  }

  const lineList = wrapTextToLines(text, availableLineWidth(pageWidth, draft.position.x), measureWidth);

  return { pageId, position: draft.position, lineList, fontSize: draft.fontSize };
}
