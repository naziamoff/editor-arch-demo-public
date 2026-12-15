import { useCallback } from "react";
import type { PageId } from "@editor/document/model/primitive";
import { useReportError } from "@/shared/error-reporting/ErrorReportingProvider";
import { useDocumentSession } from "./DocumentSessionProvider";

/**
 * Measures text in the font the document inserts new text with on that page, i.e. how wide it will really be.
 * Asynchronous: the writer measures, off the main thread. A failed measure is reported, and the change it was
 * for is not made.
 */
export function useMeasureInsertText() {
  const session = useDocumentSession();
  const reportError = useReportError();

  return useCallback(
    async (pageId: PageId, text: string, fontSize: number) => {
      try {
        return await session.measureInsertTextWidth(pageId, text, fontSize);
      } catch (cause) {
        reportError({ code: "change.apply-failed", cause, context: { stage: "measure-text" } });
        throw cause;
      }
    },
    [session, reportError],
  );
}
