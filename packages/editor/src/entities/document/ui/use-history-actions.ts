import { useMemo } from "react";
import { useReportError } from "@/shared/error-reporting/ErrorReportingProvider";
import { useDocumentSession } from "./DocumentSessionProvider";

export function useHistoryActions() {
  const session = useDocumentSession();
  const reportError = useReportError();

  return useMemo(() => {
    const step = async (direction: "undo" | "redo") => {
      try {
        await (direction === "undo" ? session.undo() : session.redo());
      } catch (cause) {
        reportError({ code: "history.step-failed", cause, context: { direction } });
        // The history feature relies on the rejection to skip its analytics event.
        throw cause;
      }
    };

    return { undo: () => step("undo"), redo: () => step("redo") };
  }, [session, reportError]);
}
