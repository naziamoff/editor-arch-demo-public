import { GlobalWorkerOptions, PDFWorker, Util, type PDFDocumentProxy } from "pdfjs-dist";
import pdfjsWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { PageId, PageTurn } from "@editor/engine-contract/page";
import type { PdfSource, PdfSourcePage, PdfSourceTextRun } from "@editor/engine-contract/pdf-source";
import { loadDocumentWithFault } from "./load-document-with-fault";

GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export interface RenderPageOptions {
  scale: number;
  devicePixelRatio: number;
  /** Aborting cancels the in-flight pdfjs render task; the returned promise then rejects. */
  signal?: AbortSignal;
}

export interface PdfjsReader {
  /** Extracts page geometry and text runs. Walks every page, so call it once, not per edit. */
  readPdfSource(): Promise<PdfSource>;
  renderPage(pageId: PageId, canvas: HTMLCanvasElement, options: RenderPageOptions): Promise<void>;
  /** Swaps in new bytes for rendering. Cheap: no text extraction. */
  refresh(bytes: Uint8Array): Promise<void>;
  close(): void;
}

function pageIndexForId(pageId: PageId): number {
  const match = /^page-(\d+)$/.exec(pageId);

  if (match === null || match[1] === undefined) throw new Error(`invalid pageId: ${pageId}`);

  return Number.parseInt(match[1], 10) - 1;
}

/**
 * Run text as the file has it. pdf.js reports glyphs used only as part of a letter as control characters,
 * and a mark drawn on the letter before it after a space; neither is in the file, and both stop the writer
 * from finding the run in the content stream (vector-pdf `pdf-read`, `cleaned`).
 */
function cleanRunText(text: string): string {
  return text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\s+(?=\p{Mn})/gu, "");
}

function finite(value: number | undefined, fallback = 0): number {
  return value !== undefined && Number.isFinite(value) ? value : fallback;
}

/** The file's /Rotate as a page turn: pdf.js already brings it to a multiple of 90 within a full turn. */
function toPageTurn(rotate: number): PageTurn {
  const turn = (((Math.round(rotate / 90) * 90) % 360) + 360) % 360;

  return turn as PageTurn;
}

async function readPagePdfSource(pdfjsDoc: PDFDocumentProxy): Promise<PdfSourcePage[]> {
  const pageList: PdfSourcePage[] = [];

  for (let pageNumber = 1; pageNumber <= pdfjsDoc.numPages; pageNumber += 1) {
    const page = await pdfjsDoc.getPage(pageNumber);
    // Unturned, whatever the file's /Rotate: page units stay in the page's own box, where the writer paints too.
    // The turn goes to the core on its own.
    const viewport = page.getViewport({ scale: 1, rotation: 0 });
    // No NFKC: a ligature "ﬁ" must stay "ﬁ", or the writer looks for "fi" and finds nothing.
    const textContent = await page.getTextContent({ disableNormalization: true });
    const textRunList: PdfSourceTextRun[] = [];

    for (const rawItem of textContent.items) {
      if (typeof rawItem !== "object" || rawItem === null) continue;
      if (!("str" in rawItem) || !("transform" in rawItem)) continue;

      const item = rawItem as { str: string; transform: number[]; width?: number; height?: number };
      const str = cleanRunText(item.str);

      if (str.trim().length === 0) continue;

      const [, , c = 0, d = 1] = item.transform;
      // Into view space (y down, crop box origin, unturned), the same space the page is drawn in.
      const [a = 1, b = 0, , , e, f] = Util.transform(viewport.transform, item.transform) as number[];
      const fontSize = Math.max(1, finite(Math.hypot(c, d), 1));
      const width = Math.max(1, finite(item.width, str.length * fontSize * 0.5));
      const height = Math.max(1, finite(item.height, fontSize));
      // The baseline's direction in view space, where y grows down: degrees clockwise as seen, whole ones.
      const rotation = (Math.round((Math.atan2(finite(b), finite(a, 1)) * 180) / Math.PI) + 360) % 360;
      const radians = (rotation * Math.PI) / 180;
      // The top-left corner as read: from the baseline's start, one font size up the text's own up.
      const position = { x: finite(e) + fontSize * Math.sin(radians), y: finite(f) - fontSize * Math.cos(radians) };

      textRunList.push(rotation === 0 ? { position, width, height, fontSize, str } : { position, width, height, fontSize, str, rotation });
    }

    pageList.push({
      id: `page-${pageNumber}`,
      width: viewport.width,
      height: viewport.height,
      turn: toPageTurn(page.rotate),
      pdfPageHeight: viewport.height,
      textRunList,
    });
  }

  return pageList;
}

export async function createPdfjsReader(bytes: Uint8Array): Promise<PdfjsReader> {
  // One worker for every document this reader opens. Without it, each getDocument spins up a fresh worker
  // (loading and parsing the pdfjs worker script), which dominated the cost of refresh.
  const worker = new PDFWorker();
  let currentBytes = bytes;
  let pdfjsDoc = await loadDocumentWithFault(currentBytes, worker);
  let refreshGeneration = 0;

  const reader: PdfjsReader = {
    readPdfSource: async () => {
      const rawBytes = currentBytes;
      const doc = pdfjsDoc;

      return { rawBytes, pageList: await readPagePdfSource(doc) };
    },
    renderPage: async (pageId, canvas, { scale, devicePixelRatio, signal }) => {
      signal?.throwIfAborted();

      const pageIndex = pageIndexForId(pageId);
      const page = await pdfjsDoc.getPage(pageIndex + 1);

      signal?.throwIfAborted();

      // Unturned, like the page's units: whoever shows the page turns the canvas together with what lies on it.
      const viewport = page.getViewport({ scale: scale * devicePixelRatio, rotation: 0 });
      const context = canvas.getContext("2d");

      if (context === null) throw new Error("Canvas 2d context is not available");

      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.style.width = `${viewport.width / devicePixelRatio}px`;
      canvas.style.height = `${viewport.height / devicePixelRatio}px`;
      const renderTask = page.render({ canvasContext: context, viewport });
      const cancelRender = () => renderTask.cancel();

      signal?.addEventListener("abort", cancelRender, { once: true });

      try {
        await renderTask.promise;
      } finally {
        signal?.removeEventListener("abort", cancelRender);
      }
    },
    refresh: async (newBytes) => {
      const generation = ++refreshGeneration;
      const nextDoc = await loadDocumentWithFault(newBytes, worker);

      // A later refresh started while this one was loading: its bytes are newer, drop ours.
      if (generation !== refreshGeneration) {
        void nextDoc.destroy().catch(() => undefined);

        return;
      }

      const oldDoc = pdfjsDoc;

      currentBytes = newBytes;
      pdfjsDoc = nextDoc;
      void oldDoc.destroy().catch(() => undefined);
    },
    close: () => {
      void pdfjsDoc
        .destroy()
        .catch(() => undefined)
        .finally(() => worker.destroy());
    },
  };

  return reader;
}
