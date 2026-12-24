import type { PageId, PageTurn } from "@editor/document/model/primitive";
import { placeAt, type PlacedBox, type PlacementPage } from "@/entities/signature/model/place-signature";
import { pagePointOf, shownPointOf, turnedSize } from "@/shared/lib/page-turn";

export interface PageSize {
  pageId: PageId;
  width: number;
  height: number;
  /** How the page is turned as shown; 0 when left out. */
  turn?: PageTurn;
}

/**
 * The same initials on every page, at the place the click had on its own page as the screen shows it: the centre
 * keeps its share of the shown page's width and height, so on a page of another size or turn the copy lands where
 * the eye expects it, upright and still inside.
 */
export function placeOnEveryPage(
  drawing: { width: number; height: number },
  placed: { box: PlacedBox; page: PlacementPage },
  height: number,
  pageList: readonly PageSize[],
): { pageId: PageId; box: PlacedBox }[] {
  const { box, page } = placed;
  const pageTurn = page.turn ?? 0;
  const shownPage = turnedSize(page, pageTurn);
  const shownCenter = shownPointOf({ x: box.position.x + box.width / 2, y: box.position.y + box.height / 2 }, page, pageTurn);
  const relativeX = shownPage.width === 0 ? 0 : shownCenter.x / shownPage.width;
  const relativeY = shownPage.height === 0 ? 0 : shownCenter.y / shownPage.height;

  return pageList.map(({ pageId, width, height: pageHeight, turn = 0 }) => {
    const target = { width, height: pageHeight, turn };
    const shownTarget = turnedSize(target, turn);
    const point = pagePointOf({ x: relativeX * shownTarget.width, y: relativeY * shownTarget.height }, target, turn);

    return { pageId, box: placeAt(drawing, point, height, target) };
  });
}
