import { useCallback } from "react";
import type { PageId, PageTurn } from "@editor/document/model/primitive";
import { useDocumentSession } from "./DocumentSessionProvider";

export interface PageSize {
  pageId: PageId;
  width: number;
  height: number;
  turn: PageTurn;
}

/**
 * Reads every page's size, in document order, when called: for an action that touches all pages at once, without
 * re-rendering on every change the way `useDocumentValue` would.
 */
export function useReadPageSizeList(): () => PageSize[] {
  const session = useDocumentSession();

  return useCallback(() => {
    const snapshot = session.getSnapshot();

    return snapshot.pageIdList.flatMap((pageId) => {
      const page = snapshot.pageById[pageId];

      return page === undefined ? [] : [{ pageId, width: page.width, height: page.height, turn: page.turn }];
    });
  }, [session]);
}
