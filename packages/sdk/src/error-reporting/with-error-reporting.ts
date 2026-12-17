import type { DocumentSession } from "@editor/document/model/document-session";
import type { FailingOperation } from "@editor/editor/shared/error-reporting/editor-operation";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import type { SafeFacts } from "@editor/engine-contract/fault";
import type { ErrorReporter } from "./create-error-reporter";

/**
 * The session the editor's UI gets: every change, undo and redo that fails is reported here, under its operation,
 * and still rejects, so the feature can drop its preview and skip its host event. Being the one way the UI
 * changes the document, it covers each action without a `try/catch` in the hooks, including actions added later.
 * Calls the host makes itself (`exportDocument`) use the session underneath and reject to the host instead.
 *
 * `degradationList` is where the writer puts what it did worse than asked (`onDegraded`). An operation that
 * succeeded reports them as warnings; one that failed drops them, because the core rolled the change back. Should
 * two operations overlap, a degradation goes with the one that settles first.
 */
export function withErrorReporting(
  session: DocumentSession,
  { reportError, reportWarning, recordSuccess }: ErrorReporter,
  degradationList: EngineDegradation[],
): DocumentSession {
  const run = async (operation: FailingOperation, facts: SafeFacts, action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      degradationList.length = 0;
      reportError(error, { operation, facts });
      throw error;
    }

    for (const degradation of degradationList.splice(0)) {
      reportWarning({ layer: "engine", ...degradation }, { operation, facts });
    }
    recordSuccess(operation, facts);
  };

  return {
    ...session,
    submitChange: (kind, payload) => run("change.submit", { changeType: kind.type }, () => session.submitChange(kind, payload)),
    undo: () => run("history.undo", {}, () => session.undo()),
    redo: () => run("history.redo", {}, () => session.redo()),
  };
}
