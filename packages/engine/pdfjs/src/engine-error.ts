import type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
import type { Fault, SafeFacts } from "@editor/engine-contract/fault";

/**
 * What the reader throws when it refuses. The message is for developers; only `fault` reaches the host. The pdfjs
 * error it was made from stays in `cause`.
 */
export class EngineError extends Error {
  override name = "EngineError";
  readonly fault: Fault;

  constructor(code: EngineFailureReason, options: { message?: string; facts?: SafeFacts; cause?: unknown } = {}) {
    super(options.message ?? code, options.cause === undefined ? undefined : { cause: options.cause });
    this.fault = { layer: "engine", code, facts: { engine: "pdfjs", ...options.facts } };
  }
}

/** pdfjs names its exceptions, and the name survives the trip from its worker. */
const LOAD_REASON_BY_PDFJS_NAME: Record<string, EngineFailureReason> = {
  PasswordException: "password-required",
  InvalidPDFException: "invalid-pdf",
  MissingPDFException: "invalid-pdf",
  FormatError: "invalid-pdf",
};

/** Turns a pdfjs load failure into an `EngineError` when pdfjs said why; anything else stays as it is. */
export function toLoadError(cause: unknown): unknown {
  const name = cause instanceof Error ? cause.name : undefined;
  const reason = name === undefined ? undefined : LOAD_REASON_BY_PDFJS_NAME[name];

  return reason === undefined ? cause : new EngineError(reason, { message: `pdfjs could not open the file: ${name}`, cause });
}
