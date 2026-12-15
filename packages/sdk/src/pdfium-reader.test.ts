import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, degrees, type PDFFont } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { PdfSource, PdfSourceTextRun } from "@editor/engine-contract/pdf-source";
import { createPdfiumReader } from "@editor/engine-pdfium/create-pdfium-reader";
import { loadPdfiumFromDisk } from "@editor/engine-pdfium/testing/load-pdfium-from-disk";
import { openPdflibWriter } from "@editor/engine-pdflib/create-pdflib-writer";
import { extractText } from "@editor/engine-pdflib/testing/extract-text";

// The PDFium reader must hand the core the `PdfSource` the pdfjs reader does: the writer finds each run in the content
// stream by its text, and the editor places covers and boxes by the run's position and size. pdf.js needs a browser
// worker, so the expected runs come from how each file was drawn: view space, the run's box top at baseline − size.
const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../apps/host/public/sample.pdf", import.meta.url));
const openReader = (bytes: Uint8Array) => createPdfiumReader(bytes, { loadModule: loadPdfiumFromDisk });

async function readSource(bytes: Uint8Array): Promise<PdfSource> {
  const reader = await openReader(bytes);

  try {
    return await reader.readPdfSource();
  } finally {
    reader.close();
  }
}

function expectRun(actual: PdfSourceTextRun | undefined, expected: PdfSourceTextRun): void {
  expect(actual?.str).toBe(expected.str);
  expect(actual?.fontSize).toBeCloseTo(expected.fontSize, 2);
  expect(actual?.height).toBeCloseTo(expected.height, 2);
  expect(actual?.position.x).toBeCloseTo(expected.position.x, 1);
  expect(actual?.position.y).toBeCloseTo(expected.position.y, 1);
  expect(actual?.width).toBeCloseTo(expected.width, 1);
}

/** Sum of the glyphs' advances. `widthOfTextAtSize` alone adds kerning, which `drawText` does not apply. */
function advanceOf(font: PDFFont, str: string, size: number): number {
  return Array.from(str).reduce((sum, char) => sum + font.widthOfTextAtSize(char, size), 0);
}

/**
 * The run `drawText(str, { x, y, size })` makes on an upright page, as the reader reports it: `left` and `top` are
 * the crop box's left and top edges in PDF space.
 */
function drawnRun(font: PDFFont, str: string, x: number, y: number, size: number, top: number, left = 0): PdfSourceTextRun {
  return {
    str,
    fontSize: size,
    height: size,
    position: { x: x - left, y: top - y - size },
    width: advanceOf(font, str, size),
  };
}

describe("the PDFium reader", () => {
  it("reads every run of the sample where it was drawn", async () => {
    const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const source = await readSource(new Uint8Array(readFileSync(SAMPLE_PDF_PATH)));

    expect(source.pageList.map((page) => [page.id, page.width, page.height])).toEqual([
      ["page-1", 420, 594],
      ["page-2", 420, 594],
      ["page-3", 420, 594],
    ]);
    source.pageList.forEach((page, pageIndex) => {
      expect(page.textRunList).toHaveLength(3);
      expectRun(page.textRunList[0], drawnRun(font, `Sample page ${pageIndex + 1}`, 40, 540, 20, 594));
      expectRun(page.textRunList[1], drawnRun(font, "This is a real PDF, rendered by pdfjs.", 40, 500, 12, 594));
      expectRun(page.textRunList[2], drawnRun(font, "Add text, highlight and undo over this background.", 52, 452, 11, 594));
    });
  });

  it("measures from the crop box, not the media box", async () => {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);
    const page = document.addPage([400, 500]);

    page.setCropBox(30, 40, 300, 400);
    page.drawText("Cropped page", { x: 60, y: 300, size: 14, font });

    const [cropped] = (await readSource(await document.save())).pageList;

    expect([cropped?.width, cropped?.height]).toEqual([300, 400]);
    // The crop box spans x 30–330 and y 40–440.
    expectRun(cropped?.textRunList[0], drawnRun(font, "Cropped page", 60, 300, 14, 440, 30));
  });

  it("turns a rotated page's size and runs into view space", async () => {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);
    const page = document.addPage([400, 500]);

    page.setRotation(degrees(90));
    page.drawText("Turned page", { x: 50, y: 400, size: 16, font });

    const [turned] = (await readSource(await document.save())).pageList;

    expect([turned?.width, turned?.height]).toEqual([500, 400]);

    const run = turned?.textRunList[0];

    // Turned 90° clockwise, the PDF point (x, y) lands at (y, x) in view space and the text reads downwards.
    expect(run?.str).toBe("Turned page");
    expect(run?.position.x).toBeCloseTo(400, 1);
    expect(run?.position.y).toBeCloseTo(50 - 16, 1);
    expect(run?.width).toBeCloseTo(advanceOf(font, "Turned page", 16), 1);
  });

  it("finds runs the writer can rewrite", async () => {
    const source = await readSource(new Uint8Array(readFileSync(SAMPLE_PDF_PATH)));
    const writer = await openPdflibWriter({ bytes: source.rawBytes, source });
    const [title, ...rest] = source.pageList[0]!.textRunList;

    await writer.renderPageText("page-1", [
      { sourceIndex: 0, text: "Edited title", fontSize: title!.fontSize, position: title!.position },
      ...rest.map((run, index) => ({ sourceIndex: index + 1, text: run.str, fontSize: run.fontSize, position: run.position })),
    ]);

    const text = await extractText(writer.getBytes());

    expect(text).toContain("Edited title");
    expect(text).not.toContain("Sample page 1");
    expect(text).toContain("This is a real PDF, rendered by pdfjs.");
    writer.close();
  });

  it("reads the bytes it is refreshed with", async () => {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);

    document.addPage([200, 200]).drawText("Second file", { x: 10, y: 100, size: 10, font });

    const nextBytes = await document.save();
    const reader = await openReader(new Uint8Array(readFileSync(SAMPLE_PDF_PATH)));

    await reader.refresh(nextBytes);

    const source = await reader.readPdfSource();

    reader.close();
    expect(source.rawBytes).toBe(nextBytes);
    expect(source.pageList.map((page) => page.textRunList.map((run) => run.str))).toEqual([["Second file"]]);
  });

  it("refuses bytes that are not a PDF with the reason the pdfjs reader gives", async () => {
    await expect(openReader(new TextEncoder().encode("not a pdf"))).rejects.toMatchObject({
      fault: { layer: "engine", code: "invalid-pdf" },
    });
  });
});
