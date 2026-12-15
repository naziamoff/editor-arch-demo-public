import type { PdfReader } from "@editor/engine-contract/pdf-reader";
import type { PdfSourcePage, PdfSourceTextRun } from "@editor/engine-contract/pdf-source";
import type { PdfiumModule } from "./init-pdfium";
import { loadPdfium } from "./load-pdfium";
import { pageIndexForId } from "./page-id";
import { PdfiumApi } from "./pdfium-api";

/** fpdfview.h render flags. */
const FPDF_ANNOT = 0x01;
/** RGBA instead of PDFium's BGRA: the order `ImageData` wants. */
const FPDF_REVERSE_BYTE_ORDER = 0x10;
const WHITE = 0xffffffff;
/**
 * `FPDF_PageToDevice` answers in whole device pixels. Mapping onto a page this many times larger keeps the view-space
 * coordinates exact to 1/1000 of a unit.
 */
const DEVICE_PRECISION = 1000;

export interface CreatePdfiumReaderOptions {
  /** Where PDFium comes from: the bundled wasm by default; tests pass one read from disk. */
  loadModule?: () => Promise<PdfiumModule>;
}

/** Run text as the file has it, as the pdfjs reader cleans it: no control characters, no space before a mark. */
function cleanRunText(text: string): string {
  return text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\s+(?=\p{Mn})/gu, "");
}

function finite(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback;
}

export async function createPdfiumReader(
  bytes: Uint8Array,
  { loadModule = loadPdfium }: CreatePdfiumReaderOptions = {},
): Promise<PdfReader<HTMLCanvasElement>> {
  const api = new PdfiumApi(await loadModule());
  const pdfium = api.m;
  const { scratch } = api;

  /** A point in PDF user space into view space: y down, crop box origin, page rotation, as the page is drawn. */
  function toViewSpace(page: number, width: number, height: number, x: number, y: number): { x: number; y: number } {
    const sizeX = Math.round(width * DEVICE_PRECISION);
    const sizeY = Math.round(height * DEVICE_PRECISION);

    pdfium.FPDF_PageToDevice(page, 0, 0, sizeX, sizeY, 0, x, y, scratch, scratch + 4);

    return { x: api.read(0, "i32") / (sizeX / width), y: api.read(4, "i32") / (sizeY / height) };
  }

  function readDouble(index: number): number {
    return api.read(index * 8, "double");
  }

  /** Size the glyph is drawn at: the `Tf` size scaled by the character's matrix, as pdf.js reports it. */
  function charFontSize(textPage: number, charIndex: number): number {
    const textObject = pdfium.FPDFText_GetTextObject(textPage, charIndex);
    const hasMatrix = pdfium.FPDFText_GetMatrix(textPage, charIndex, scratch);
    // FS_MATRIX is six floats: a b c d e f.
    const c = api.read(8, "float");
    const d = api.read(12, "float");
    const hasSize = textObject !== 0 && pdfium.FPDFTextObj_GetFontSize(textObject, scratch + 32);
    const tfSize = api.read(32, "float");

    if (hasMatrix && hasSize) return Math.abs(tfSize) * Math.hypot(c, d);

    return pdfium.FPDFText_GetFontSize(textPage, charIndex);
  }

  /**
   * One run per text object: PDFium makes one for each text-showing operator, the unit the writer finds in the
   * content stream. Spaces and line breaks PDFium adds between objects are not in the file and are skipped.
   */
  function readTextRunList(page: number, width: number, height: number): PdfSourceTextRun[] {
    const textPage = pdfium.FPDFText_LoadPage(page);

    if (textPage === 0) return [];

    const runList: PdfSourceTextRun[] = [];

    try {
      const charCount = pdfium.FPDFText_CountChars(textPage);
      let current: { textObject: number; first: number; last: number; text: string } | null = null;

      const flush = () => {
        if (current === null) return;

        const str = cleanRunText(current.text);

        if (str.trim().length > 0) runList.push(toRun(current.first, current.last, str));

        current = null;
      };

      const toRun = (first: number, last: number, str: string): PdfSourceTextRun => {
        pdfium.FPDFText_GetCharOrigin(textPage, first, scratch, scratch + 8);
        // Read before the next call: every call writes its answer into the same scratch block.
        const originX = readDouble(0);
        const originY = readDouble(1);
        const origin = toViewSpace(page, width, height, originX, originY);

        // FS_RECTF: left top right bottom, as floats. The loose box spans the glyph's advance, not its ink.
        pdfium.FPDFText_GetLooseCharBox(textPage, last, scratch);
        const right = api.read(8, "float");
        const end = toViewSpace(page, width, height, right, originY);
        const fontSize = Math.max(1, finite(charFontSize(textPage, first), 1));
        const runWidth = Math.max(1, finite(Math.hypot(end.x - origin.x, end.y - origin.y), str.length * fontSize * 0.5));

        return {
          position: { x: finite(origin.x), y: finite(origin.y) - fontSize },
          width: runWidth,
          height: fontSize,
          fontSize,
          str,
        };
      };

      for (let charIndex = 0; charIndex < charCount; charIndex += 1) {
        if (pdfium.FPDFText_IsGenerated(textPage, charIndex) === 1) continue;

        const textObject = pdfium.FPDFText_GetTextObject(textPage, charIndex);
        const unicode = pdfium.FPDFText_GetUnicode(textPage, charIndex);
        const char = unicode > 0xffff ? String.fromCodePoint(unicode) : String.fromCharCode(unicode);

        if (current === null || current.textObject !== textObject) {
          flush();
          current = { textObject, first: charIndex, last: charIndex, text: char };
        } else {
          current.last = charIndex;
          current.text += char;
        }
      }

      flush();
    } finally {
      pdfium.FPDFText_ClosePage(textPage);
    }

    return runList;
  }

  let currentBytes = bytes;
  let document = api.openDocument(bytes);

  return {
    readPdfSource: async () => {
      const pageCount = pdfium.FPDF_GetPageCount(document.handle);
      const pageList: PdfSourcePage[] = [];

      for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        pageList.push(
          api.withPage(document, pageIndex, (page) => {
            const width = pdfium.FPDF_GetPageWidthF(page);
            const height = pdfium.FPDF_GetPageHeightF(page);

            return {
              id: `page-${pageIndex + 1}`,
              width,
              height,
              pdfPageHeight: height,
              textRunList: readTextRunList(page, width, height),
            };
          }),
        );
      }

      return { rawBytes: currentBytes, pageList };
    },
    renderPage: async (pageId, canvas, { scale, devicePixelRatio, signal }) => {
      signal?.throwIfAborted();
      // PDFium renders on this thread and cannot be stopped midway: yield first, so a render the editor has already
      // replaced (zoom, scroll, a newer edit) is dropped before it blocks.
      await new Promise((resolve) => setTimeout(resolve, 0));
      signal?.throwIfAborted();

      const pixelScale = scale * devicePixelRatio;
      const image = api.withPage(document, pageIndexForId(pageId), (page) => {
        const width = Math.max(1, Math.floor(pdfium.FPDF_GetPageWidthF(page) * pixelScale));
        const height = Math.max(1, Math.floor(pdfium.FPDF_GetPageHeightF(page) * pixelScale));
        const bitmap = pdfium.FPDFBitmap_Create(width, height, 1);

        if (bitmap === 0) throw new Error(`PDFium could not allocate a ${width}×${height} bitmap`);

        try {
          pdfium.FPDFBitmap_FillRect(bitmap, 0, 0, width, height, WHITE);
          pdfium.FPDF_RenderPageBitmap(bitmap, page, 0, 0, width, height, 0, FPDF_ANNOT | FPDF_REVERSE_BYTE_ORDER);

          const pointer = pdfium.FPDFBitmap_GetBuffer(bitmap);
          // Copied out: the bitmap's memory is freed below, and the wasm heap may move when it grows.
          const pixels = new Uint8ClampedArray(api.heap().buffer, pointer, width * height * 4).slice();

          return new ImageData(pixels, width, height);
        } finally {
          pdfium.FPDFBitmap_Destroy(bitmap);
        }
      });
      const context = canvas.getContext("2d");

      if (context === null) throw new Error("Canvas 2d context is not available");

      canvas.width = image.width;
      canvas.height = image.height;
      canvas.style.width = `${image.width / devicePixelRatio}px`;
      canvas.style.height = `${image.height / devicePixelRatio}px`;
      context.putImageData(image, 0, 0);
    },
    refresh: async (newBytes) => {
      // Synchronous: no later refresh can overtake this one, so the newest bytes always win.
      const next = api.openDocument(newBytes);

      api.closeDocument(document);
      document = next;
      currentBytes = newBytes;
    },
    close: () => {
      api.closeDocument(document);
      api.dispose();
    },
  };
}
