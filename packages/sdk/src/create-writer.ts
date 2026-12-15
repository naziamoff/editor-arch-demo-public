import type { DocumentWriter } from "@editor/engine-contract/document-writer";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import type { PageEngine } from "@editor/engine-contract/page-engine";
import type { PdfSource } from "@editor/engine-contract/pdf-source";

/**
 * Which engine writes the file: the only place that knows. The core and the editor see `DocumentWriter` and
 * `PageEngine`. pdf-lib by default; `VITE_PDF_WRITER=pdfium pnpm dev` writes with PDFium instead. It is chosen apart
 * from the reader, so any reader goes with any writer. Each engine is a chunk of its own.
 */
const usesPdfium = import.meta.env.VITE_PDF_WRITER === "pdfium";

export async function createWriter(
  source: PdfSource,
  onDegraded: (degradation: EngineDegradation) => void,
): Promise<DocumentWriter> {
  const { loadBundledFont } = await import("@editor/engine-pdflib/fonts/load-bundled-font");

  if (usesPdfium) {
    const { openPdfiumWriter } = await import("@editor/engine-pdfium/create-pdfium-writer");

    return openPdfiumWriter({
      bytes: source.rawBytes,
      source,
      // The catalogue files `pnpm fonts:fetch` puts next to the pdf-lib engine; only the name says which.
      loadFont: (fileName) => loadBundledFont({ file: fileName, upstream: "", bytes: 0 }),
      onDegraded,
    });
  }

  const { openPdflibWriter } = await import("@editor/engine-pdflib/create-pdflib-writer");

  return openPdflibWriter({ bytes: source.rawBytes, source, loadFont: loadBundledFont, onDegraded });
}

export async function loadPageEngine(): Promise<PageEngine> {
  if (usesPdfium) return (await import("@editor/engine-pdfium/pdfium-page-engine")).pdfiumPageEngine;

  return (await import("@editor/engine-pdflib/pdflib-page-engine")).pdflibPageEngine;
}
