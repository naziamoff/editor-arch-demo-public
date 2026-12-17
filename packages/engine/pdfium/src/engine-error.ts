import type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
import type { Fault, SafeFacts } from "@editor/engine-contract/fault";

/**
 * What the PDFium reader, writer and page engine throw when it refuses. The message is for developers; only `fault` reaches the host.
 */
export class EngineError extends Error {
  override name = "EngineError";
  readonly fault: Fault;

  constructor(code: EngineFailureReason, options: { message?: string; facts?: SafeFacts; cause?: unknown } = {}) {
    super(options.message ?? code, options.cause === undefined ? undefined : { cause: options.cause });
    this.fault = { layer: "engine", code, facts: { engine: "pdfium", ...options.facts } };
  }
}

/** `FPDF_GetLastError` codes (fpdfview.h) that say why PDFium could not open the bytes. */
const LOAD_REASON_BY_PDFIUM_ERROR: Record<number, EngineFailureReason> = {
  /** FPDF_ERR_FILE: for bytes in memory, unreadable rather than missing. */
  2: "invalid-pdf",
  /** FPDF_ERR_FORMAT */
  3: "invalid-pdf",
  /** FPDF_ERR_PASSWORD */
  4: "password-required",
};

/** An `EngineError` when PDFium said why it refused the file; a plain `Error` with the code otherwise. */
export function toLoadError(errorCode: number): Error {
  const reason = LOAD_REASON_BY_PDFIUM_ERROR[errorCode];
  const message = `PDFium could not open the file: error ${errorCode}`;

  return reason === undefined
    ? new Error(message)
    : new EngineError(reason, { message, facts: { pdfiumError: errorCode } });
}
