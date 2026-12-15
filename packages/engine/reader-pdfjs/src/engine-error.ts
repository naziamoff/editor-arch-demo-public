import type { EngineFailure } from "@editor/engine-contract/engine-failure";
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
