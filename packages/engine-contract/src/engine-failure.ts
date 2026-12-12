/**
 * Why an engine refused to open a file or apply a primitive: a stable code plus fields that are safe to send
 * to the host's monitoring. Never the document's text: `scripts` says which writing systems the text used.
 */
export type EngineFailureReason =
  /** No face has a glyph for some of the text: not the document's, the standard one or the catalogue's. */
  | "no-glyph"
  /** The fallback font is needed inside a `'` or `"` text operator, which the writer does not rebuild. */
  | "fallback-in-quote-operator"
  /** The text to change is no longer where the writer read it from. */
  | "text-not-found"
  | "no-text-operand"
  | "redaction-target-not-found"
  | "edits-overlap"
  | "page-not-found"
  | "object-not-found"
  | "unsupported-primitive"
  /** A font the text needs could not be loaded: `font` names its file. */
  | "font-unavailable"
  /** The bytes are not a PDF the engine can parse. */
  | "invalid-pdf"
  | "password-required"
  /** A bug in the engine rather than a property of the document. */
  | "internal";

export interface EngineFailure {
  reason: EngineFailureReason;
  /** The PDF's name of the font concerned, e.g. "Helvetica", or the catalogue file that could not be loaded. */
  font?: string;
  /** Writing systems in the text that failed, e.g. ["latin", "cyrillic"]. */
  scripts?: string[];
}

/** Engines throw an `Error` with a `failure` field; this reads it back without knowing which engine threw. */
export function engineFailureOf(error: unknown): EngineFailure | null {
  if (typeof error !== "object" || error === null || !("failure" in error)) return null;

  const { failure } = error;

  if (typeof failure !== "object" || failure === null || !("reason" in failure)) return null;

  return typeof failure.reason === "string" ? (failure as EngineFailure) : null;
}
