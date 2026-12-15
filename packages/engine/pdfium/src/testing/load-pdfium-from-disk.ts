import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { initPdfium, type PdfiumModule } from "../init-pdfium";

const require = createRequire(import.meta.url);
let pdfium: Promise<PdfiumModule> | null = null;

/** PDFium for tests: the package's wasm read from disk, started once per test file. */
export function loadPdfiumFromDisk(): Promise<PdfiumModule> {
  pdfium ??= (async () => {
    const wasm = readFileSync(require.resolve("@embedpdf/pdfium/pdfium.wasm"));

    return initPdfium(wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) as ArrayBuffer);
  })();

  return pdfium;
}
