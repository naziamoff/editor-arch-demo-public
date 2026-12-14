import type { PageId } from "@editor/document/model/primitive";
import { placeAt, type PlacedBox } from "@/entities/signature/model/place-signature";

export interface PageSize {
  pageId: PageId;
  width: number;
  height: number;
}

/**
 * The same initials on every page, at the place the click had on its own page: the centre keeps its share of the
 * page's width and height, so on a page of another size the copy lands where the eye expects it, still inside.
 */
export function placeOnEveryPage(
  drawing: { width: number; height: number },
  placed: { box: PlacedBox; page: { width: number; height: number } },
  height: number,
  pageList: readonly PageSize[],
): { pageId: PageId; box: PlacedBox }[] {
  const { box, page } = placed;
  const relativeX = page.width === 0 ? 0 : (box.position.x + box.width / 2) / page.width;
  const relativeY = page.height === 0 ? 0 : (box.position.y + box.height / 2) / page.height;

  return pageList.map(({ pageId, width, height: pageHeight }) => ({
    pageId,
    box: placeAt(drawing, { x: relativeX * width, y: relativeY * pageHeight }, height, { width, height: pageHeight }),
  }));
}
