import type { PageEngine } from "@editor/engine-contract/page-engine";
import { EngineError } from "./engine-error";
import type { PdfiumModule } from "./init-pdfium";
import { loadPdfium } from "./load-pdfium";
import { PdfiumApi, type OpenDocument } from "./pdfium-api";

/**
 * Page operations on PDFium: pages are copied between documents with `FPDF_ImportPagesByIndex`. Takes the bundled
 * wasm, shared with the reader and the writer, unless given another (tests read it from disk).
 */
export function createPdfiumPageEngine(loadModule: () => Promise<PdfiumModule> = loadPdfium): PageEngine {
  async function withApi<TResult>(use: (api: PdfiumApi) => TResult): Promise<TResult> {
    const api = new PdfiumApi(await loadModule());

    try {
      return use(api);
    } finally {
      api.dispose();
    }
  }

  function withOpen<TResult>(api: PdfiumApi, bytes: Uint8Array, use: (document: OpenDocument) => TResult): TResult {
    const document = api.openDocument(bytes);

    try {
      return use(document);
    } finally {
      api.closeDocument(document);
    }
  }

  /** Appends pages of `from` to `into`: the listed ones in order, or all of them. */
  function importPages(api: PdfiumApi, into: OpenDocument, from: OpenDocument, pageIndexList: number[] | null): void {
    const insertAt = api.m.FPDF_GetPageCount(into.handle);
    const imported =
      pageIndexList === null
        ? api.m.FPDF_ImportPagesByIndex(into.handle, from.handle, 0, 0, insertAt)
        : api.withBytes(new Uint8Array(new Int32Array(pageIndexList).buffer), (pointer) =>
            api.m.FPDF_ImportPagesByIndex(into.handle, from.handle, pointer, pageIndexList.length, insertAt),
          );

    if (!imported) throw new EngineError("internal", { message: "PDFium could not copy the pages" });
  }

  return {
    countPages: (bytes) => withApi((api) => withOpen(api, bytes, (document) => api.m.FPDF_GetPageCount(document.handle))),
    extractPages: (bytes, pageIndexList) =>
      withApi((api) =>
        withOpen(api, bytes, (source) => {
          const pageCount = api.m.FPDF_GetPageCount(source.handle);
          const missing = pageIndexList.find((pageIndex) => pageIndex < 0 || pageIndex >= pageCount);

          if (missing !== undefined) {
            throw new EngineError("page-not-found", { message: `the file has no page ${missing + 1}` });
          }

          const result = api.newDocument();

          try {
            importPages(api, result, source, pageIndexList);

            return api.saveDocument(result);
          } finally {
            api.closeDocument(result);
          }
        }),
      ),
    concatDocuments: (byteList) =>
      withApi((api) => {
        const result = api.newDocument();

        try {
          for (const bytes of byteList) withOpen(api, bytes, (source) => importPages(api, result, source, null));

          return api.saveDocument(result);
        } finally {
          api.closeDocument(result);
        }
      }),
  };
}

export const pdfiumPageEngine: PageEngine = createPdfiumPageEngine();
