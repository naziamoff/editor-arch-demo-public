import type { SafeFacts } from "@editor/engine-contract/fault";

/**
 * Every action of the editor that can fail and reach the host, with how bad its failure is. A report says which of
 * them failed (`operation`) and why (`code`, from the error itself): severity is the operation's, because the same
 * cause means a dead editor while opening a file and one lost action while editing it.
 *
 * `fatal`: the editor cannot be used. `error`: one action did not happen, the editor still works.
 */
export const editorOperationCatalog = {
  // Opening the file.
  "document.load": "fatal",
  // Loading the texts of the editor's language: on failure the editor works in English.
  "messages.load": "error",
  // React took the whole tree down: the editor's area is blank until the host mounts it again.
  "editor.crash": "fatal",
  "change.apply": "error",
  "history.undo": "error",
  "history.redo": "error",
  // Drawing a page.
  "page.render": "error",
  // Reading a signature from an uploaded picture.
  "signature.trace": "error",
  // A feature's controls failed to render: only that slot is gone, the rest of the editor works.
  "feature.render": "error",
  // Putting the document back after a refused change.
  "document.recover": "error",
  // An action failed and nothing below it reported why.
  "action.unhandled": "error",
} as const satisfies Record<string, Exclude<ErrorSeverity, "warning">>;

/**
 * Two questions, in order. Did the action happen? No: a failure, as bad as its operation says (`fatal` or `error`).
 * Yes, but worse than asked, e.g. letters set in a standard face (a degradation): `warning`, whatever the operation.
 */
export type ErrorSeverity = "fatal" | "error" | "warning";

export type EditorOperation = keyof typeof editorOperationCatalog;

/**
 * Reports a failure of one operation. Report once, where the operation is owned; reporting the same error again
 * (it bubbled up to `fireAndForget`) is a no-op, so a caller that cannot tell whether it was reported may report it.
 * `facts`: only numbers, flags and our own identifiers, never text taken from the document.
 */
export type ReportError = (error: unknown, occurrence: { operation: EditorOperation; facts?: SafeFacts }) => void;
