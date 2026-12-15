import { EncryptedPDFError, PDFDocument } from "pdf-lib";
import { EngineError } from "./engine-error";

/**
 * Opens bytes the caller handed in. Only this call is wrapped, so the reason is what pdf-lib said about the bytes
 * themselves: encrypted, or not a PDF it can parse. Its own error stays as the cause.
 */
export function loadPdf(bytes: Uint8Array, at: { fileIndex?: number } = {}): Promise<PDFDocument> {
  return PDFDocument.load(bytes).catch((cause: unknown) => {
    const reason = cause instanceof EncryptedPDFError ? "password-required" : "invalid-pdf";

    throw new EngineError(
      `pdf-lib could not open the file (${bytes.byteLength} bytes)`,
      { reason, byteLength: bytes.byteLength, ...at },
      { cause },
    );
  });
}
