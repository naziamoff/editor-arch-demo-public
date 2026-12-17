import type { DocumentFaultCode } from "@editor/document/model/document-error";
import type { EngineDegradationCode } from "@editor/engine-contract/engine-degradation";
import type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
import type { FaultLayer, SafeFacts } from "@editor/engine-contract/fault";
import type { MessagesDegradationCode, MessagesFaultCode } from "@editor/editor/shared/i18n/messages-error";

export type { DocumentFaultCode } from "@editor/document/model/document-error";
export type { EngineDegradationCode } from "@editor/engine-contract/engine-degradation";
export type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
export type { FaultLayer, SafeFacts } from "@editor/engine-contract/fault";
export type { MessagesDegradationCode, MessagesFaultCode } from "@editor/editor/shared/i18n/messages-error";

/**
 * The root cause, from the deepest error of ours in the chain. `"unexpected"` when no error of ours is in it: the
 * failure came from a library or the browser, and `chain` holds what they said. New codes come with new releases,
 * so a host must accept codes it does not know. A `warning` report carries a degradation's code
 * (`EngineDegradationCode`, `MessagesDegradationCode`): the action happened, worse than asked.
 */
export type EditorFaultCode =
  | EngineFailureReason
  | DocumentFaultCode
  | EngineDegradationCode
  | MessagesFaultCode
  | MessagesDegradationCode
  | "unexpected";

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

