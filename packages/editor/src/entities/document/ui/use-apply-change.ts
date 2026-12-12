import { useCallback } from "react";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { useReportError } from "@/shared/error-reporting/ErrorReportingProvider";
import { useDocumentSession } from "./DocumentSessionProvider";

export function useApplyChange() {
  const session = useDocumentSession();
  const reportError = useReportError();

  return useCallback(
    async <TPayload,>(kind: ChangeKind<TPayload>, payload: TPayload): Promise<void> => {
      try {
        await session.applyChange(kind, payload);
      } catch (cause) {
        reportError({ code: "change.apply-failed", cause, context: { changeType: kind.type } });
        // Feature models rely on the rejection to skip their analytics event (see `CommitChange`).
        throw cause;
      }
    },
    [session, reportError],
  );
}
