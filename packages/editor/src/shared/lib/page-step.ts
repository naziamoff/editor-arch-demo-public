import type { PageId } from "@editor/document/model/primitive";

/**
 * Where a page moved `step` places along the order stands: the page it goes before, null for the end, undefined when
 * it is at the edge already and cannot go that way.
 */
export function beforePageIdForStep(order: readonly PageId[], pageId: PageId, step: number): PageId | null | undefined {
  const index = order.indexOf(pageId);

  if (index === -1) return undefined;

  const targetIndex = Math.min(Math.max(index + step, 0), order.length - 1);

  if (targetIndex === index) return undefined;

  return order.filter((other) => other !== pageId)[targetIndex] ?? null;
}
