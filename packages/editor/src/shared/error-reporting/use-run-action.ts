import { useCallback } from "react";
import { useReportError } from "./ErrorReportingProvider";

/**
 * Starts an action from an event handler without awaiting it. The failure was already reported where the action
 * is owned (the session, a hook), so it is only kept from becoming an unhandled rejection on the host's page;
 * a failure nobody reported is reported here, so none is lost.
 */
export function useRunAction(): (action: Promise<unknown>) => void {
  const reportError = useReportError();

  return useCallback(
    (action) => {
      action.catch((error: unknown) => reportError(error, { operation: "action.unhandled" }));
    },
    [reportError],
  );
}
