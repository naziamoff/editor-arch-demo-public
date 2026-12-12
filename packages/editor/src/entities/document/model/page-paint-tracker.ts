import type { PageId } from "@editor/document/model/primitive";

/**
 * Records which content revision each page canvas has put on screen, so UI that shows a preview of a
 * pending change (an input, a dragged box) can keep it until the canvas actually shows the result.
 */
export interface PagePaintTracker {
  markPainted(pageId: PageId, contentRevision: number): void;
  /** Resolves once the page has painted `contentRevision` or a later one. */
  waitForPaint(pageId: PageId, contentRevision: number): Promise<void>;
}

interface PaintWaiter {
  contentRevision: number;
  resolve: () => void;
}

export function createPagePaintTracker(): PagePaintTracker {
  const paintedRevisionByPage = new Map<PageId, number>();
  const waiterListByPage = new Map<PageId, PaintWaiter[]>();

  const hasPainted = (pageId: PageId, contentRevision: number) =>
    (paintedRevisionByPage.get(pageId) ?? -1) >= contentRevision;

  return {
    markPainted: (pageId, contentRevision) => {
      paintedRevisionByPage.set(pageId, Math.max(contentRevision, paintedRevisionByPage.get(pageId) ?? -1));

      const waiterList = waiterListByPage.get(pageId) ?? [];
      const stillWaitingList = waiterList.filter((waiter) => !hasPainted(pageId, waiter.contentRevision));

      for (const waiter of waiterList) {
        if (!stillWaitingList.includes(waiter)) waiter.resolve();
      }

      waiterListByPage.set(pageId, stillWaitingList);
    },
    waitForPaint: (pageId, contentRevision) => {
      if (hasPainted(pageId, contentRevision)) return Promise.resolve();

      return new Promise((resolve) => {
        waiterListByPage.set(pageId, [...(waiterListByPage.get(pageId) ?? []), { contentRevision, resolve }]);
      });
    },
  };
}
