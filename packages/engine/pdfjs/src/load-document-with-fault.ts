import { getDocument, type PDFDocumentProxy, type PDFWorker } from "pdfjs-dist";
import type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
import { EngineError } from "./engine-error";

/** pdfjs names its exceptions, and the name survives the trip from its worker. */
const LOAD_REASON_BY_PDFJS_NAME: Record<string, EngineFailureReason> = {
  PasswordException: "password-required",
  InvalidPDFException: "invalid-pdf",
  MissingPDFException: "invalid-pdf",
  FormatError: "invalid-pdf",
};

/**
 * pdf.js `getDocument` for error reporting: when pdf.js says why it cannot open the bytes, it throws an
 * `EngineError` whose `fault` says so (`password-required` or `invalid-pdf`), with pdf.js's own error as the cause.
 * A failure pdf.js does not name is passed on as it is. Use it wherever the reader opens bytes.
 */
export function loadDocumentWithFault(bytes: Uint8Array, worker: PDFWorker): Promise<PDFDocumentProxy> {
  return getDocument({ data: new Uint8Array(bytes), worker }).promise.catch((cause: unknown) => {
    const name = cause instanceof Error ? cause.name : undefined;
    const reason = name === undefined ? undefined : LOAD_REASON_BY_PDFJS_NAME[name];

    throw reason === undefined
      ? cause
      : new EngineError(reason, { message: `pdfjs could not open the file: ${name}`, cause });
  });
}
