import type { PdfReader } from "@editor/engine-contract/pdf-reader";

/**
 * Which engine reads and draws the file. The only place that knows: the rest of the sdk, the editor and the core see
 * `PdfReader`. pdfjs by default; `VITE_PDF_READER=pdfium pnpm dev` opens files with PDFium instead. Each engine is a
 * chunk of its own, so a build fetches only the one it runs.
 */
export async function createReader(bytes: Uint8Array): Promise<PdfReader<HTMLCanvasElement>> {
  if (import.meta.env.VITE_PDF_READER === "pdfium") {
    const { createPdfiumReader } = await import("@editor/engine-pdfium/create-pdfium-reader");

    return createPdfiumReader(bytes);
  }

  const { createPdfjsReader } = await import("@editor/engine-pdfjs/create-pdfjs-reader");

  return createPdfjsReader(bytes);
}
