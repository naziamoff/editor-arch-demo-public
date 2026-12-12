import { useCallback } from "react";
import type { PageId } from "@editor/document/model/primitive";
import { useDocumentSession } from "./DocumentSessionProvider";

/** Measures text in the font the document inserts new text with on that page, i.e. how wide it will really be. */
export function useMeasureInsertText() {
  const session = useDocumentSession();

  return useCallback(
    (pageId: PageId, text: string, fontSize: number) => session.measureInsertTextWidth(pageId, text, fontSize),
    [session],
  );
}
