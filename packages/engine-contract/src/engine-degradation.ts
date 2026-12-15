import type { SafeFacts } from "./fault";

/**
 * Something the engine did as asked, but worse than asked: the change is in the file, and the user may see the
 * difference. Not a failure, so nothing is thrown; the engine tells whoever opened it, and the host gets a warning.
 */
export type EngineDegradationCode =
  /** Letters the run's own font lacks were set in a standard face: `font` the run's face, `fallback` the one used. */
  "font-fallback";

export interface EngineDegradation {
  code: EngineDegradationCode;
  /** The same kind of facts a failure carries: never the document's text. */
  facts: SafeFacts;
}
