import type { DocumentFaultCode } from "@editor/document/model/document-error";
import type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
import type { FaultLayer, SafeFacts } from "@editor/engine-contract/fault";

export type { DocumentFaultCode } from "@editor/document/model/document-error";
export type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
export type { FaultLayer, SafeFacts } from "@editor/engine-contract/fault";

/**
 * The root cause, from the deepest error of ours in the chain. `"unexpected"` when no error of ours is in it: the
 * failure came from a library or the browser, and `chain` holds what they said. New codes come with new releases,
 * so a host must accept codes it does not know.
 */
export type EditorFaultCode = EngineFailureReason | DocumentFaultCode | "unexpected";

/** One link of the chain from what failed down to why. */
export type CauseFrame =
  | {
      /** An error of ours: `message` is built from `code` and `facts` only, so it never carries document text. */
      origin: "ours";
      layer: FaultLayer;
      code: string;
      message: string;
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

/** What went wrong in a call that failed, read from the error it rejected with. */
export interface EditorFailure {
  code: EditorFaultCode;
  /** Who failed and on what, e.g. `"font-unavailable (font=arimo-regular.ttf, scripts=latin,cyrillic)"`. */
  message: string;
  /** Facts of every link of ours together: the inner, more specific link wins a clash. */
  facts: SafeFacts;
  /** From the outermost link down to the root cause. */
  chain: CauseFrame[];
  /**
   * For the host's monitoring, `captureException(failure.error)`: one error per link, joined by the standard
   * `cause`, each with its original stack. Errors of ours carry the link's message instead of their own.
   */
  error: Error;
}
