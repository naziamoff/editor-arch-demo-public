import type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
import type { Fault, SafeFacts } from "@editor/engine-contract/fault";

/**
 * What the writer throws when it refuses. The message is for developers and may quote the document; only `fault`
 * reaches the host. What the writer failed on in turn (a font loader's error) goes in `cause`.
 */
export class EngineError extends Error {
  override name = "EngineError";
  readonly fault: Fault;

  constructor(code: EngineFailureReason, options: { message?: string; facts?: SafeFacts; cause?: unknown } = {}) {
    super(options.message ?? code, options.cause === undefined ? undefined : { cause: options.cause });
    this.fault = { layer: "engine", code, facts: { engine: "pdflib", ...options.facts } };
  }
}
