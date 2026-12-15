/**
 * Every action of the editor that can fail and reach the host, keyed by name. A report says which of them failed
 * (`operation`) and why (`code`, from the error itself): severity is the operation's, because the same cause
 * means a dead editor while opening a file and one lost action while editing it.
 */
export const editorOperationCatalog = {
  "document.load": { severity: "fatal", description: "Opening the file" },
  // React took the whole tree down: the editor's area is blank until the host mounts it again.
  "editor.crash": { severity: "fatal", description: "Showing the editor" },
  "change.apply": { severity: "error", description: "Applying a change to the document" },
  "history.undo": { severity: "error", description: "Undoing the last change" },
  "history.redo": { severity: "error", description: "Redoing the last undone change" },
  "page.render": { severity: "error", description: "Drawing a page" },
  "signature.trace": { severity: "error", description: "Reading a signature from an uploaded picture" },
  // Only that slot is gone; the rest of the editor works.
  "feature.render": { severity: "error", description: "Showing a feature's controls" },
  "document.recover": { severity: "error", description: "Putting the document back after a refused change" },
  "action.unhandled": { severity: "error", description: "An action failed and nothing below it reported why" },
} as const satisfies Record<string, { severity: FailureSeverity; description: string }>;

/**
 * Two questions, in order. Did the action happen? No: a failure, and its operation says how bad (`FailureSeverity`).
 * Yes, but worse than asked, e.g. letters set in a standard face (a degradation): `warning`, whatever the operation.
 */
export type ErrorSeverity = FailureSeverity | "warning";

/**
 * Does the editor still work after this failure? `fatal`: no, the editor cannot be used. `error`: yes, one action
 * did not happen.
 */
export type FailureSeverity = "fatal" | "error";

export type EditorOperation = keyof typeof editorOperationCatalog;

/** Only numbers, flags and our own identifiers: never text taken from the document. */
export type ErrorFacts = Readonly<Record<string, string | number | boolean>>;

/**
 * Reports a failure of one operation. Report once, where the operation is owned; reporting the same error again
 * (it bubbled up to `fireAndForget`) is a no-op, so a caller that cannot tell whether it was reported may report it.
 */
export type ReportError = (error: unknown, occurrence: { operation: EditorOperation; facts?: ErrorFacts }) => void;
