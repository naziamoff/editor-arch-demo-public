import type { PageId } from "@editor/document/model/primitive";

/**
 * The order with the moving pages taken out and put back together, in their own order, before `beforePageId`, or at
 * the end when it is null. A moving page as `beforePageId` stands for the first page after it that stays.
 */
export function orderWithMoved(
  order: readonly PageId[],
  movingPageIdList: readonly PageId[],
  beforePageId: PageId | null,
): PageId[] {
  const movingSet = new Set(movingPageIdList);
  const moving = order.filter((pageId) => movingSet.has(pageId));
  const staying = order.filter((pageId) => !movingSet.has(pageId));
  const beforeIndex = beforePageId === null ? -1 : order.indexOf(beforePageId);
  const anchor = beforeIndex === -1 ? undefined : order.slice(beforeIndex).find((pageId) => !movingSet.has(pageId));
  const insertIndex = anchor === undefined ? staying.length : staying.indexOf(anchor);

  return [...staying.slice(0, insertIndex), ...moving, ...staying.slice(insertIndex)];
}

export function isSameOrder(left: readonly PageId[], right: readonly PageId[]): boolean {
  return left.length === right.length && left.every((pageId, index) => pageId === right[index]);
}
