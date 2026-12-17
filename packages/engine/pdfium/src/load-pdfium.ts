import pdfiumWasmUrl from "@embedpdf/pdfium/pdfium.wasm?url";
import { initPdfium, type PdfiumModule } from "./init-pdfium";

let browserPdfium: Promise<PdfiumModule> | null = null;

/** The browser's PDFium: the wasm is fetched from the bundle on first use, then shared by every document. */
export function loadPdfium(): Promise<PdfiumModule> {
  browserPdfium ??= fetch(pdfiumWasmUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`PDFium wasm failed to load: HTTP ${response.status}`);

      return response.arrayBuffer();
    })
    .then(initPdfium)
    .catch((cause: unknown) => {
      // Let the next document try again instead of failing forever on one bad fetch.
      browserPdfium = null;
      throw cause;
    });

  return browserPdfium;
}
