import type { EngineFailure, EngineFailureReason } from "@editor/engine-contract/engine-failure";
import type { Fault } from "@editor/engine-contract/fault";

/**
 * What the reader throws when it refuses. The message is for developers; `failure` and `fault` are what the host
 * may see. The pdfjs error it was made from stays in `cause`.
 */
export class EngineError extends Error {
  override name = "EngineError";
  readonly fault: Fault;

  constructor(
    message: string,
    readonly failure: EngineFailure,
    options?: { cause: unknown },
  ) {
    super(message, options);
    this.fault = { layer: "engine", code: failure.reason, facts: { engine: "pdfjs" } };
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

  return reason === undefined ? cause : new EngineError(`pdfjs could not open the file: ${name}`, { reason }, { cause });
}
