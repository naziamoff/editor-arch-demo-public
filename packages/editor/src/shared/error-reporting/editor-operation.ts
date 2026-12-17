import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import type { SafeFacts } from "@editor/engine-contract/fault";
import type { MessagesDegradationCode } from "../i18n/messages-error";

/**
 * Every action of the editor that can fail and reach the host, with how bad its failure is. A report says which of
 * them failed (`operation`) and why (`code`, from the error itself): severity is the operation's, because the same
 * cause means a dead editor while opening a file and one lost action while editing it.
 *
 * `fatal`: the editor cannot be used. `error`: one action did not happen, the editor still works. `warning`: an
 * operation that cannot fail, only happen worse than asked: it is only ever reported through `reportWarning`.
 */
export const editorOperationCatalog = {
  // Opening the file.
  "document.load": "fatal",
  // Loading the texts of the editor's language: on failure the editor works in English.
  "messages.load": "error",
  // React took the whole tree down: the editor's area is blank until the host mounts it again.
  "editor.crash": "fatal",
  "change.submit": "error",
  "history.undo": "error",
  "history.redo": "error",
  // Drawing a page.
  "page.render": "error",
  // Reading a signature from an uploaded picture.
  "signature.trace": "error",
  // Showing a text of the editor's language: it is always shown, in English or as its key when the user's
  // language fails.
  "message.format": "warning",
  // A feature's controls failed to render: only that slot is gone, the rest of the editor works.
  "feature.render": "error",
  // Putting the document back after a refused change.
  "document.recover": "error",
  // An action failed and nothing below it reported why.
  "action.unhandled": "error",
} as const satisfies Record<string, ErrorSeverity>;

/**
 * Two questions, in order. Did the action happen? No: a failure, as bad as its operation says (`fatal` or `error`).
 * Yes, but worse than asked, e.g. letters set in a standard face (a degradation): `warning`, whatever the operation.
 */
export type ErrorSeverity = "fatal" | "error" | "warning";

export type EditorOperation = keyof typeof editorOperationCatalog;

/** An operation whose failure is a failure: what `reportError` takes. */
export type FailingOperation = {
  [TOperation in EditorOperation]: (typeof editorOperationCatalog)[TOperation] extends "warning" ? never : TOperation;
}[EditorOperation];

/**
 * Reports a failure of one operation. Report once, where the operation is owned; reporting the same error again
 * (it bubbled up to `fireAndForget`) is a no-op, so a caller that cannot tell whether it was reported may report it.
 * `facts`: only numbers, flags and our own identifiers, never text taken from the document.
 */
export type ReportError = (error: unknown, occurrence: { operation: FailingOperation; facts?: SafeFacts }) => void;

/** Something done worse than asked, said by the layer that did it: the engine's writer, or the editor's own texts. */
export type Degradation =
  | (EngineDegradation & { layer: "engine" })
  | { layer: "editor"; code: MessagesDegradationCode; facts: SafeFacts };

/**
 * Reports an operation that happened worse than asked, as a `warning`. Called once the operation is known to have
 * happened. The same degradation is sent once per instance (the same font, the same text): once says it.
 */
export type ReportWarning = (degradation: Degradation, occurrence: { operation: EditorOperation; facts?: SafeFacts }) => void;
