import type { PageId, PageTurn, Point } from "@editor/document/model/primitive";
import { pagePointOf } from "@/shared/lib/page-turn";

export interface PagePointHit {
  pageId: PageId;
  /** In page units. */
  point: Point;
}

/** A page's own box and how it is turned as shown. */
export interface PageShape {
  width: number;
  height: number;
  turn: PageTurn;
}

/**
 * The page under a point of the screen and the point on it, in page units. Nothing when something other than the
 * page lies there: a bar floating over it, the panel, the space between pages. `pageShapeOf` gives the page's size
 * in page units and its turn, so the scale is read off its box on screen and the point is turned back onto the page.
 */
export function pagePointAt(clientX: number, clientY: number, pageShapeOf: (pageId: PageId) => PageShape | undefined): PagePointHit | null {
  const pageElement = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-page-id]");
  const pageId = pageElement?.dataset.pageId;
  const shape = pageId === undefined ? undefined : pageShapeOf(pageId);

  if (pageElement === null || pageElement === undefined || pageId === undefined || shape === undefined) return null;

  return { pageId, point: pointOnPage(pageElement, shape, clientX, clientY) };
}

/** A point of the screen on the given page's element, in page units. The element is the page's box as shown. */
export function pointOnPage(pageElement: HTMLElement, shape: PageShape, clientX: number, clientY: number): Point {
  const box = pageElement.getBoundingClientRect();
  const shownWidth = shape.turn === 90 || shape.turn === 270 ? shape.height : shape.width;
  const scale = shownWidth === 0 ? 1 : box.width / shownWidth;

  return pagePointOf({ x: (clientX - box.left) / scale, y: (clientY - box.top) / scale }, shape, shape.turn);
}
