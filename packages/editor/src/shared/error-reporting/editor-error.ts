/**
 * Every failure the editor reports to the host, keyed by code. The host groups and alerts by the code;
 * `description` becomes the report's message, so the message never carries text from the document.
 */
export const editorErrorCatalog = {
  "document.load-failed": { severity: "fatal", description: "The file could not be opened" },
  "change.apply-failed": { severity: "error", description: "The core refused a change" },
  "history.step-failed": { severity: "error", description: "Undo or redo failed" },
  "page.render-failed": { severity: "warning", description: "A page could not be drawn" },
} as const satisfies Record<string, { severity: ErrorSeverity; description: string }>;

export type ErrorSeverity = "fatal" | "error" | "warning";

export type EditorErrorCode = keyof typeof editorErrorCatalog;

/** Only numbers, flags and our own identifiers: never text taken from the document. */
export type ErrorContext = Record<string, number | boolean | string>;

/** A failure as the editor sees it; the sdk turns it into the host's report. */
export interface ErrorOccurrence {
  code: EditorErrorCode;
  cause: unknown;
  context?: ErrorContext;
}

export type ReportError = (occurrence: ErrorOccurrence) => void;
