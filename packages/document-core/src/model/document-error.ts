import type { Fault, SafeFacts } from "@editor/engine-contract/fault";

export type DocumentFaultCode =
  /** A primitive named a page the document does not have. */
  | "unknown-page"
  /** A primitive named an object the page does not have. */
  | "unknown-object"
  /** A primitive meant for one kind of mark named a mark of another kind. */
  | "object-type-mismatch"
  /** The writer refused to rebuild a page for the new state; `cause` says why. */
  | "page-rebuild-failed"
  /** The pages were rebuilt, but the new bytes could not be handed on (the reader could not reopen them). */
  | "bytes-refresh-failed"
  /** After a refused change, the writer could not put back the pages it had already rebuilt. */
  | "rollback-failed"
  /** The document was closed before the operation was over, or before it was asked for. */
  | "session-closed"
  | "page-range-empty"
  /** A password was set to the empty string: a file cannot ask for nothing. */
  | "empty-password"
  /** A change would leave the document without pages. */
  | "last-page"
  /** A new page order left out a page the document has, named one it does not, or named one twice. */
  | "page-order-mismatch";

/**
 * What the core throws. The message is for developers and may name ids; the host is only sent `fault`.
 * A failure from below (the writer, the reader) stays in `cause`, so the host sees both what the core was doing
 * and why it could not.
 */
export class DocumentError extends Error {
  override name = "DocumentError";
  readonly fault: Fault;

  constructor(code: DocumentFaultCode, options: { message?: string; facts?: SafeFacts; cause?: unknown } = {}) {
    super(options.message ?? code, options.cause === undefined ? undefined : { cause: options.cause });
    this.fault = { layer: "document", code, facts: options.facts ?? {} };
  }
}

