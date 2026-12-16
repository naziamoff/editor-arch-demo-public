import type { DocumentSession } from "@editor/document/model/document-session";
import type { EditorOperation } from "@editor/editor/shared/error-reporting/editor-operation";
import type { SafeFacts } from "@editor/engine-contract/fault";
import type { ErrorReporter } from "./create-error-reporter";

/**
 * The session the editor's UI gets: every change, undo and redo that fails is reported here, under its operation,
 * and still rejects, so the feature can drop its preview and skip its host event. Being the one way the UI
 * changes the document, it covers each action without a `try/catch` in the hooks, including actions added later.
 * Calls the host makes itself (`exportDocument`) use the session underneath and reject to the host instead.
 * What the writer did worse than asked is not a failure: it reaches the host as an event (`withDegradationEvents`).
 */
export function withErrorReporting(
  session: DocumentSession,
  { reportError, recordSuccess }: ErrorReporter,
): DocumentSession {
  const run = async (operation: EditorOperation, facts: SafeFacts, action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      reportError(error, { operation, facts });
      throw error;
    }

    recordSuccess(operation, facts);
  };

  return {
    ...session,
    applyChange: (kind, payload) => run("change.apply", { changeType: kind.type }, () => session.applyChange(kind, payload)),
    undo: () => run("history.undo", {}, () => session.undo()),
    redo: () => run("history.redo", {}, () => session.redo()),
  };
}
