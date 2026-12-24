import { useMemo } from "react";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { fillStopList, type FillStop } from "../model/fill-stops";

/** The form's stops in reading order, kept while the document stays the same. */
export function useFillStops(): FillStop[] {
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  const pageById = useDocumentValue((snapshot) => snapshot.pageById);

  return useMemo(() => fillStopList(pageIdList, (pageId) => pageById[pageId]?.objectList ?? [], (pageId) => pageById[pageId]), [pageIdList, pageById]);
}
