import type { EngineFailure } from "@editor/engine-contract/engine-failure";
import type { Fault } from "@editor/engine-contract/fault";

/**
 * What the writer throws when it refuses. The message is for developers and may quote the document; `failure` and
 * `fault` are what the host may see. What the writer failed on in turn (a font loader's error) goes in `cause`.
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
    this.fault = toFault(failure);
  }
}

function toFault({ reason, font, scripts, fileIndex, byteLength }: EngineFailure): Fault {
  return {
    layer: "engine",
    code: reason,
    facts: {
      engine: "pdflib",
      ...(font === undefined ? {} : { font }),
      ...(scripts === undefined || scripts.length === 0 ? {} : { scripts: scripts.join(",") }),
      ...(fileIndex === undefined ? {} : { fileIndex }),
      ...(byteLength === undefined ? {} : { byteLength }),
    },
  };
}
