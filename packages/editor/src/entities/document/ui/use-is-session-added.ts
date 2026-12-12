import type { ObjectId, PageId } from "@editor/document/model/primitive";
import { useDocumentValue } from "./use-document-value";

export function useIsSessionAdded(pageId: PageId, objectId: ObjectId): boolean {
  return useDocumentValue((snapshot) => snapshot.pageById[pageId]?.sessionAddedIdSet.has(objectId) ?? false);
}
