import type { PageId, Point } from "@editor/document/model/primitive";

export interface PagePointHit {
  pageId: PageId;
  /** In page units. */
  point: Point;
}

/**
 * The page under a point of the screen and the point on it, in page units. Nothing when something other than the
 * page lies there: a bar floating over it, the panel, the space between pages. `pageWidth` gives the page's size in
 * page units, so the scale is read off its box on screen.
 */
export function pagePointAt(clientX: number, clientY: number, pageWidth: (pageId: PageId) => number | undefined): PagePointHit | null {
  const pageElement = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-page-id]");
  const pageId = pageElement?.dataset.pageId;

  if (pageElement === null || pageElement === undefined || pageId === undefined) return null;

  return { pageId, point: pointOnPage(pageElement, pageWidth(pageId), clientX, clientY) };
}

/** A point of the screen on the given page's element, in page units. */
export function pointOnPage(pageElement: HTMLElement, pageWidth: number | undefined, clientX: number, clientY: number): Point {
  const box = pageElement.getBoundingClientRect();
  const scale = pageWidth === undefined || pageWidth === 0 ? 1 : box.width / pageWidth;

  return { x: (clientX - box.left) / scale, y: (clientY - box.top) / scale };
}
