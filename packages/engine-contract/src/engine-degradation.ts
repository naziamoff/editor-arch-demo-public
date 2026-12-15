import type { SafeFacts } from "./fault";

/**
 * Something the engine did as asked, but worse than asked: the change is in the file, and the user may see the
 * difference. Not a failure, so nothing is thrown; the engine tells whoever opened it, and the host gets a warning.
 */
// No codes yet: each comes with the place in an engine that tells of it.
export type EngineDegradationCode = never;

export interface EngineDegradation {
  code: EngineDegradationCode;
  /** The same kind of facts a failure carries: never the document's text. */
  facts: SafeFacts;
}
