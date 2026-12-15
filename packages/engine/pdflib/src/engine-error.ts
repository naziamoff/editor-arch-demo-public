import type { EngineFailure } from "@editor/engine-contract/engine-failure";

/** What the writer throws when it refuses: the message is for developers, `failure` is what the host may see. */
export class EngineError extends Error {
  override name = "EngineError";

  constructor(
    message: string,
    readonly failure: EngineFailure,
  ) {
    super(message);
  }
}

