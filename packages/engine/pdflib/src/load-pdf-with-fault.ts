import { EncryptedPDFError, PDFDocument } from "pdf-lib";
import { EngineError } from "./engine-error";

/**
 * `PDFDocument.load` for error reporting: when pdf-lib cannot open the bytes, it throws an `EngineError` whose
 * `fault` says why (`password-required` or `invalid-pdf`, with `byteLength` and `fileIndex`), with pdf-lib's own
 * error as the cause. Use it wherever the writer opens bytes a caller handed in. Only this call is wrapped, so the
 * reason is about the bytes themselves.
 */
export function loadPdfWithFault(
  bytes: Uint8Array,
  at: { fileIndex?: number } = {},
): Promise<PDFDocument> {
  return PDFDocument.load(bytes).catch((cause: unknown) => {
    const reason = cause instanceof EncryptedPDFError ? "password-required" : "invalid-pdf";

    throw new EngineError(reason, {
      message: `pdf-lib could not open the file (${bytes.byteLength} bytes)`,
      facts: { byteLength: bytes.byteLength, ...at },
      cause,
    });
  });
}
