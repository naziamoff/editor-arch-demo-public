import type { Fault, SafeFacts } from "@editor/engine-contract/fault";

export type DocumentFaultCode =
  /** A primitive named a page the document does not have. */
  | "page-not-found"
  /** A primitive named an object the page does not have. */
  | "object-not-found"
  /** A primitive meant for one kind of mark named a mark of another kind. */
  | "object-type-mismatch"
  /** The writer refused to rebuild a page for the new state; `cause` says why. */
  | "page-rebuild-failed"
  /** The pages were rebuilt, but the new bytes could not be handed on (the reader could not reopen them). */
  | "bytes-refresh-failed"
  /** After a refused change, the writer could not put back the pages it had already rebuilt. */
  | "rollback-failed"
  | "page-range-empty";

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

/**
 * For `.catch`: rejects again with a `DocumentError` of `code` that keeps the rejection as its `cause`, so a step
 * can say what the core was doing without a `try/catch` of its own.
 */
export function rethrowAsDocumentError(
  code: DocumentFaultCode,
  options: { message?: string; facts?: SafeFacts } = {},
): (cause: unknown) => never {
  const rethrow = (cause: unknown): never => {
    const error = new DocumentError(code, { ...options, cause });

    // Start the stack at the step that failed, not inside this helper (V8 only; elsewhere the helper stays on top).
    Error.captureStackTrace?.(error, rethrow);
    throw error;
  };

  return rethrow;
}
