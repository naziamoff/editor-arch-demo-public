import { useMemo } from "react";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { detectPlaces, type FoundPlace } from "../model/detect-places";

/** The places to fill in the document has now; a field put on one takes it off the list. */
export function useFoundPlaces(): FoundPlace[] {
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  const pageById = useDocumentValue((snapshot) => snapshot.pageById);

  return useMemo(
    () =>
      detectPlaces(
        pageIdList.flatMap((pageId) => {
          const page = pageById[pageId];

          return page === undefined ? [] : [{ pageId, objectList: page.objectList, boundsById: page.boundsById }];
        }),
      ),
    [pageIdList, pageById],
  );
}
