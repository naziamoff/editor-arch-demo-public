import type { DocumentFaultCode } from "@editor/document/model/document-error";
import type { EngineDegradationCode } from "@editor/engine-contract/engine-degradation";
import type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
import type { FaultLayer, SafeFacts } from "@editor/engine-contract/fault";
import type { EditorError } from "../error-reporting/describe-failure";

export type { DocumentFaultCode } from "@editor/document/model/document-error";
export type { EngineDegradationCode } from "@editor/engine-contract/engine-degradation";
export type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
export type { FaultLayer, SafeFacts } from "@editor/engine-contract/fault";

/**
 * The root cause, from the deepest error of ours in the chain. `"unexpected"` when no error of ours is in it: the
 * failure came from a library or the browser, and `chain` holds what they said. New codes come with new releases,
 * so a host must accept codes it does not know. A `warning` report carries a degradation's code
 * (`EngineDegradationCode`): the action happened, worse than asked.
 */
export type EditorFaultCode = EngineFailureReason | DocumentFaultCode | EngineDegradationCode | "unexpected";

/** One link of the chain from what failed down to why. */
export type CauseFrame =
  | {
      /**
       * An error of ours: `code` and `facts` say it all. Its own message is for developers and may quote the
       * document, so it is not passed on.
       */
      origin: "ours";
      layer: FaultLayer;
      code: string;
      facts: SafeFacts;
    }
  | {
      /**
       * Someone else's error (pdf-lib, pdf.js, the browser), passed on as it was thrown: `code` is its name
       * (`"TypeError"`), `message` its own words. The editor does not filter them; the host decides what to send.
       */
      origin: "foreign";
      code: string;
      message: string;
    };

/** What went wrong, read from the chain of errors under the failed operation. */
export interface EditorFailure {
  code: EditorFaultCode;
  /**
   * A line for people: the root `code`, e.g. `"font-unavailable"`, or with no error of ours the foreign root's own
   * words, `"unexpected: TypeError: x is undefined"`. Facts stay out of it, so the same cause reads the same way.
   */
  message: string;
  /** Facts of every link of ours together: the inner, more specific link wins a clash. */
  facts: SafeFacts;
  /** From the outermost link down to the root cause. */
  chain: CauseFrame[];
  /**
   * For the host's monitoring, `captureException(failure.error)`: one error per link, joined by the standard
   * `cause`, each with its original stack. Errors of ours carry their code instead of their own message.
   */
  error: EditorError;
}
