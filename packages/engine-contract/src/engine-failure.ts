/**
 * Why an engine refused to open a file or apply a primitive: a stable code plus fields that are safe to send
 * to the host's monitoring. Never the document's text: `scripts` says which writing systems the text used.
 * An engine's error carries it as the `code` of the `fault` every layer's error has (see `fault.ts`).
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
  /** The file is locked with a password: it opens only once one is given. */
  | "password-required"
  /** The password given does not open the file. */
  | "password-incorrect"
  /** The file is locked in a way the engine cannot open: a security handler other than the standard one. */
  | "encryption-unsupported"
  /** A bug in the engine rather than a property of the document. */
  | "internal";

