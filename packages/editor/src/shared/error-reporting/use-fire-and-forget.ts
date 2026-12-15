import { useCallback, useContext } from "react";
import { useReportError } from "./ErrorReportingProvider";
import { FeatureScopeContext } from "./feature-scope";

/**
 * For an action started and not awaited, typically from an event handler: `fireAndForget(() => commitHighlight(…))`.
 * Nobody waits on it, so its failure would otherwise escape to the host's page: a rejection as an unhandled one, a
 * throw while building its arguments out of React's event handler, past every error boundary. Taking a function
 * catches both. The failure was usually reported already where the action is owned (the session), and the reporter
 * does not send it twice; a failure nobody reported is reported here as `action.unhandled`, with the feature slot it
 * started from. Code that awaits the action, or handles its failure itself, does not need it.
 */
export function useFireAndForget(): (action: () => Promise<unknown>) => void {
  const reportError = useReportError();
  const scope = useContext(FeatureScopeContext);

  return useCallback(
    (action) => {
      const report = (error: unknown) =>
        reportError(error, { operation: "action.unhandled", facts: scope === null ? {} : { ...scope } });

      try {
        action().catch(report);
      } catch (error) {
        report(error);
      }
    },
    [reportError, scope],
  );
}
