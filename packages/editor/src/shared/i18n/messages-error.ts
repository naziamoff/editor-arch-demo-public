import type { Fault, SafeFacts } from "@editor/engine-contract/fault";

export type MessagesFaultCode =
  /** The host asked for a language the editor has no texts in. */
  | "locale-unsupported"
  /** The texts of the language could not be loaded (most often their file did not arrive); `cause` says why. */
  | "messages-unavailable";

/**
 * A text that could not be shown as written, reported as a warning: the editor showed the English text or, failing
 * that, the text's key. Types and tests keep it from happening; one in production means a hole in them.
 */
export type MessagesDegradationCode = "message-unformattable";

/** What `loadMessages` throws. Either way the editor goes on in the source language. */
export class MessagesError extends Error {
  override name = "MessagesError";
  readonly fault: Fault;

  constructor(code: MessagesFaultCode, options: { facts?: SafeFacts; cause?: unknown } = {}) {
    super(code, options.cause === undefined ? undefined : { cause: options.cause });
    this.fault = { layer: "editor", code, facts: options.facts ?? {} };
  }
}
