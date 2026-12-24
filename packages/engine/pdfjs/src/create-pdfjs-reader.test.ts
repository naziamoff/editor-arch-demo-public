import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { degrees, PDFDocument, StandardFonts } from "pdf-lib";
import { afterEach, describe, expect, it } from "vitest";
import type { PdfjsReader } from "./create-pdfjs-reader";
import { createPdfjsReaderInNode } from "./testing/create-pdfjs-reader-in-node";

const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../../apps/host/public/sample.pdf", import.meta.url));

const openReaderList: PdfjsReader[] = [];

async function openReader(bytes: Uint8Array): Promise<PdfjsReader> {
  const reader = await createPdfjsReaderInNode(bytes);

  openReaderList.push(reader);

  return reader;
}

afterEach(() => {
  for (const reader of openReaderList.splice(0)) reader.close();
});

interface DrawnText {
  text: string;
  x: number;
  y: number;
  size: number;
  /** Counter-clockwise, as pdf-lib takes it. */
  rotate?: number;
}

/** A one-page PDF with the given text drawn in Helvetica, in PDF units (y up, from the media box corner). */
async function makePdf(
  page: { width: number; height: number; rotate?: number; cropBox?: [number, number, number, number] },
  textList: DrawnText[],
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const pdfPage = document.addPage([page.width, page.height]);

  if (page.rotate !== undefined) pdfPage.setRotation(degrees(page.rotate));
  if (page.cropBox !== undefined) pdfPage.setCropBox(...page.cropBox);

  for (const { text, x, y, size, rotate } of textList) {
    pdfPage.drawText(text, { x, y, size, font, ...(rotate === undefined ? {} : { rotate: degrees(rotate) }) });
  }

  return document.save();
}

describe("reading a file", () => {
  it("gives each page its id, box and text runs, top-left corners in page units with y down", async () => {
    const bytes = new Uint8Array(readFileSync(SAMPLE_PDF_PATH));
    const source = await (await openReader(bytes)).readPdfSource();

    expect(source.rawBytes).toBe(bytes);
    expect(source.pageList.map(({ id, width, height, turn }) => ({ id, width, height, turn }))).toEqual([
      { id: "page-1", width: 420, height: 594, turn: 0 },
      { id: "page-2", width: 420, height: 594, turn: 0 },
      { id: "page-3", width: 420, height: 594, turn: 0 },
    ]);
    expect(source.pageList[0]?.textRunList).toEqual([
      { str: "Sample page 1", position: { x: 40, y: 34 }, fontSize: 20, height: 20, width: expect.closeTo(134.52, 2) },
      { str: "This is a real PDF, rendered by pdfjs.", position: { x: 40, y: 82 }, fontSize: 12, height: 12, width: expect.closeTo(198.07, 2) },
      { str: "Add text, highlight and undo over this background.", position: { x: 52, y: 131 }, fontSize: 11, height: 11, width: expect.closeTo(244.58, 2) },
    ]);
  });

  it("places a run one font size above its baseline, measured from the top of the page", async () => {
    const source = await (await openReader(await makePdf({ width: 400, height: 600 }, [{ text: "Hello", x: 30, y: 500, size: 10 }]))).readPdfSource();

    expect(source.pageList[0]?.textRunList).toEqual([
      { str: "Hello", position: { x: 30, y: 90 }, fontSize: 10, height: 10, width: expect.closeTo(22.78, 2) },
    ]);
  });

  it("measures from the crop box: its corner is the page's origin and its size the page's size", async () => {
    const bytes = await makePdf({ width: 400, height: 600, cropBox: [50, 100, 300, 400] }, [{ text: "Hello", x: 60, y: 450, size: 10 }]);
    const [page] = (await (await openReader(bytes)).readPdfSource()).pageList;

    expect(page).toMatchObject({ width: 300, height: 400, pdfPageHeight: 400 });
    expect(page?.textRunList[0]?.position).toEqual({ x: 10, y: 40 });
  });

  it("gives the file's /Rotate as the page's turn and keeps the box and the runs unturned", async () => {
    const turnedBy = async (rotate: number) => {
      const bytes = await makePdf({ width: 300, height: 500, rotate }, [{ text: "Hello", x: 30, y: 400, size: 10 }]);

      return (await (await openReader(bytes)).readPdfSource()).pageList[0];
    };

    for (const [rotate, turn] of [[90, 90], [180, 180], [270, 270], [-90, 270]] as const) {
      expect(await turnedBy(rotate)).toMatchObject({ width: 300, height: 500, turn, textRunList: [{ str: "Hello", position: { x: 30, y: 90 } }] });
    }
  });

  it("gives text set sideways its turn, clockwise as seen, and its top-left corner as read", async () => {
    // pdf-lib turns counter-clockwise: -90 sets the line reading down the page, the tops of its letters to the right.
    const bytes = await makePdf({ width: 400, height: 600 }, [{ text: "Down", x: 100, y: 400, size: 10, rotate: -90 }]);
    const [run] = (await (await openReader(bytes)).readPdfSource()).pageList[0]?.textRunList ?? [];

    expect(run).toMatchObject({ str: "Down", rotation: 90, fontSize: 10, height: 10 });
    expect(run?.position.x).toBeCloseTo(110, 6);
    expect(run?.position.y).toBeCloseTo(200, 6);
  });

  it("leaves out runs of nothing but spaces", async () => {
    const bytes = await makePdf({ width: 400, height: 600 }, [
      { text: "   ", x: 30, y: 500, size: 10 },
      { text: "Kept", x: 30, y: 450, size: 10 },
    ]);

    expect((await (await openReader(bytes)).readPdfSource()).pageList[0]?.textRunList.map(({ str }) => str)).toEqual(["Kept"]);
  });

  it("refuses bytes that are not a PDF with invalid-pdf, pdf.js's own error under it", async () => {
    const failure = await createPdfjsReaderInNode(new TextEncoder().encode("not a pdf")).catch((error: unknown) => error);

    expect(failure).toMatchObject({ name: "EngineError", fault: { layer: "engine", code: "invalid-pdf", facts: { engine: "pdfjs" } } });
    expect((failure as Error).cause).toMatchObject({ name: "InvalidPDFException" });
  });
});

describe("refreshing the bytes", () => {
  it("reads the new bytes from then on", async () => {
    const reader = await openReader(await makePdf({ width: 400, height: 600 }, [{ text: "Before", x: 30, y: 500, size: 10 }]));
    const after = await makePdf({ width: 300, height: 500 }, [{ text: "After", x: 30, y: 400, size: 10 }]);

    await reader.refresh(after);
    const source = await reader.readPdfSource();

    expect(source.rawBytes).toBe(after);
    expect(source.pageList[0]).toMatchObject({ width: 300, height: 500, textRunList: [{ str: "After" }] });
  });
});
