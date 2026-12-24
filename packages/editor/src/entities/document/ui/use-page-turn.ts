import type { PageId, PageTurn } from "@editor/document/model/primitive";
import { useDocumentValue } from "./use-document-value";

/** How far the page is turned as shown: what a tool needs to read the pointer, or to put something on it upright. */
export function usePageTurn(pageId: PageId): PageTurn {
  return useDocumentValue((snapshot) => snapshot.pageById[pageId]?.turn ?? 0);
}
