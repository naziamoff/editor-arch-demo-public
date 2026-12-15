import { useCallback, useContext } from "react";
import { useReportError } from "./ErrorReportingProvider";
import { FeatureScopeContext } from "./feature-scope";

/**
 * Starts an action from an event handler without awaiting it. The failure was already reported where the action
 * is owned (the session, a hook), so it is only kept from becoming an unhandled rejection on the host's page;
 * a failure nobody reported is reported here, so none is lost, with the feature slot it started from.
 */
export function useRunAction(): (action: Promise<unknown>) => void {
  const reportError = useReportError();
  const scope = useContext(FeatureScopeContext);

  return useCallback(
    (action) => {
      action.catch((error: unknown) =>
        reportError(error, { operation: "action.unhandled", facts: scope === null ? {} : { ...scope } }),
      );
    },
    [reportError, scope],
  );
}
