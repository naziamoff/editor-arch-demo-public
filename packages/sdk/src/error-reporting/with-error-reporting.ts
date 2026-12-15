import type { DocumentSession } from "@editor/document/model/document-session";
import type { ErrorFacts, EditorOperation } from "@editor/editor/shared/error-reporting/editor-operation";
import type { ErrorReporter } from "./create-error-reporter";

/**
 * The session the editor's UI gets: every change, undo and redo that fails is reported here, under its operation,
 * and still rejects, so the feature can drop its preview and skip its analytics event. Being the one way the UI
 * changes the document, it covers each action without a `try/catch` in the hooks, including actions added later.
 * Calls the host makes itself (`exportDocument`) use the session underneath and reject to the host instead.
 */
export function withErrorReporting(
  session: DocumentSession,
  { reportError, recordSuccess, enterOperation }: ErrorReporter,
): DocumentSession {
  const run = async (operation: EditorOperation, facts: ErrorFacts, action: () => Promise<void>) => {
    // A page the writer rebuilds worse than asked meanwhile is reported as a warning under this operation.
    const leave = enterOperation(operation, facts);

    try {
      await action();
    } catch (error) {
      reportError(error, { operation, facts });
      throw error;
    } finally {
      leave();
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
