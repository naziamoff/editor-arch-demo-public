import type { PageId } from "@editor/document/model/primitive";
import { useDocumentValue } from "./use-document-value";

/** The page's place in the document, from 0; -1 when there is no such page. Events carry it instead of the page id. */
export function usePageIndex(pageId: PageId | null): number {
  return useDocumentValue((snapshot) => (pageId === null ? -1 : snapshot.pageIdList.indexOf(pageId)));
}
