import type { ObjectBounds, ObjectId, PageId } from "@editor/document/model/primitive";
import { useDocumentValue } from "./use-document-value";

export function useObjectBounds(pageId: PageId, objectId: ObjectId): ObjectBounds | null {
  return useDocumentValue((snapshot) => snapshot.pageById[pageId]?.boundsById[objectId] ?? null);
}
