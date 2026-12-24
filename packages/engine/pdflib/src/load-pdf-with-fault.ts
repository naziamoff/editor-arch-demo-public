import { PDFDocument } from "pdf-lib";
import { EngineError } from "./engine-error";

/**
 * `PDFDocument.load` for error reporting: when pdf-lib cannot open the bytes, it throws an `EngineError` whose
 * `fault` says why (`password-required` or `invalid-pdf`, with `byteLength` and `fileIndex`), with pdf-lib's own
 * error as the cause. Use it wherever the writer opens bytes a caller handed in. Only this call is wrapped, so the
 * reason is about the bytes themselves.
 */
export async function loadPdfWithFault(bytes: Uint8Array, at: { fileIndex?: number } = {}): Promise<PDFDocument> {
  const facts = { byteLength: bytes.byteLength, ...at };
  // An encrypted file is told by the file itself: pdf-lib's EncryptedPDFError is an ES5 class, which `instanceof`
  // does not recognise, so its refusal would read as an invalid file.
  const document = await PDFDocument.load(bytes, { ignoreEncryption: true }).catch((cause: unknown) => {
    throw new EngineError("invalid-pdf", { message: `pdf-lib could not open the file (${bytes.byteLength} bytes)`, facts, cause });
  });

  if (document.isEncrypted) {
    throw new EngineError("password-required", { message: `the file is encrypted (${bytes.byteLength} bytes)`, facts });
  }

  return document;
}
