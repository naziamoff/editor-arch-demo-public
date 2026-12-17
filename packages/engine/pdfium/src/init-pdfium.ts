import { init } from "@embedpdf/pdfium";

export type PdfiumModule = Awaited<ReturnType<typeof init>>;

/** Starts PDFium from the wasm binary. One instance serves every document; it is never torn down. */
export async function initPdfium(wasmBinary: ArrayBuffer): Promise<PdfiumModule> {
  const pdfium = await init({ wasmBinary });

  pdfium.PDFiumExt_Init();

  return pdfium;
}
