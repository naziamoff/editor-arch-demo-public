import type { PageId } from "@editor/document/model/primitive";

/** The pages picked in the grid, and the page a Shift-click range starts from. */
export interface PageSelection {
  pageIdList: readonly PageId[];
  anchorPageId: PageId | null;
}

/** How a click picks: the page alone, the page added or taken away (⌘, Ctrl, the checkbox, Space), or a range (Shift). */
export type PickMode = "only" | "toggle" | "range";

export const EMPTY_PAGE_SELECTION: PageSelection = { pageIdList: [], anchorPageId: null };

export function selectOnly(pageId: PageId): PageSelection {
  return { pageIdList: [pageId], anchorPageId: pageId };
}

/** The selection after a pick on `pageId`; `order` is the document's pages in order. */
export function pickPage(selection: PageSelection, pageId: PageId, order: readonly PageId[], mode: PickMode): PageSelection {
  if (mode === "toggle") {
    const isSelected = selection.pageIdList.includes(pageId);

    return {
      pageIdList: isSelected ? selection.pageIdList.filter((id) => id !== pageId) : [...selection.pageIdList, pageId],
      anchorPageId: pageId,
    };
  }

  const anchorIndex = selection.anchorPageId === null ? -1 : order.indexOf(selection.anchorPageId);
  const pageIndex = order.indexOf(pageId);

  if (mode === "range" && anchorIndex !== -1 && pageIndex !== -1) {
    return {
      pageIdList: order.slice(Math.min(anchorIndex, pageIndex), Math.max(anchorIndex, pageIndex) + 1),
      anchorPageId: selection.anchorPageId,
    };
  }

  return selectOnly(pageId);
}

export function selectAllPages(order: readonly PageId[]): PageSelection {
  return { pageIdList: [...order], anchorPageId: order[0] ?? null };
}

/**
 * The selected pages the document still has, in document order. Undo and delete change the pages under the
 * selection, so it is always read through this.
 */
export function selectedPagesOf(selection: PageSelection, order: readonly PageId[]): PageId[] {
  return order.filter((pageId) => selection.pageIdList.includes(pageId));
}
