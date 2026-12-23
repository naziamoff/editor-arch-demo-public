import type { PageId } from "@editor/document/model/primitive";
import type { PageRect } from "../model/field-clip";

/** Less than this on screen, in pixels either way, and the page counts as out of view. */
const MIN_VISIBLE_PX = 40;

/**
 * The part of a page that shows in the editor's scroll area, in page units; null when too little of it does. Looks
 * for the page inside `scope`, so a second editor on the host's page is left alone.
 */
export function visiblePartOfPage(scope: ParentNode, pageId: PageId, pageWidth: number): PageRect | null {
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

  const scale = pageWidth === 0 ? 1 : page.width / pageWidth;

  return { x: (left - page.left) / scale, y: (top - page.top) / scale, width: (right - left) / scale, height: (bottom - top) / scale };
}
