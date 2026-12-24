import type { PageId } from "@editor/document/model/primitive";
import { pageBoxOf } from "@/shared/lib/page-turn";
import type { PageRect } from "../model/field-clip";
import type { PageShape } from "./page-point-at";

/** Less than this on screen, in pixels either way, and the page counts as out of view. */
const MIN_VISIBLE_PX = 40;

/**
 * The part of a page that shows in the editor's scroll area, in page units; null when too little of it does. Looks
 * for the page inside `scope`, so a second editor on the host's page is left alone. On a turned page, the part on
 * screen is turned back onto the page.
 */
export function visiblePartOfPage(scope: ParentNode, pageId: PageId, shape: PageShape): PageRect | null {
  const pageElement = scope.querySelector<HTMLElement>(`[data-page-id="${pageId}"]`);
  const scroller = pageElement?.closest<HTMLElement>("[data-page-scroller]");

  if (pageElement === null || pageElement === undefined || scroller === null || scroller === undefined) return null;

  const page = pageElement.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  const left = Math.max(page.left, view.left);
  const right = Math.min(page.right, view.right);
  const top = Math.max(page.top, view.top);
  const bottom = Math.min(page.bottom, view.bottom);

  if (right - left < MIN_VISIBLE_PX || bottom - top < MIN_VISIBLE_PX) return null;

  const shownWidth = shape.turn === 90 || shape.turn === 270 ? shape.height : shape.width;
  const scale = shownWidth === 0 ? 1 : page.width / shownWidth;
  const shown = { x: (left - page.left) / scale, y: (top - page.top) / scale, width: (right - left) / scale, height: (bottom - top) / scale };

  return pageBoxOf(shown, shape, shape.turn);
}
