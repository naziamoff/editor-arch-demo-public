import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { beforeAll, describe, expect, it } from "vitest";
import type { DocumentWriter, PageText, PaintCommand } from "@editor/engine-contract/document-writer";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import { faultOf } from "@editor/engine-contract/fault";
import type { PageEngine } from "@editor/engine-contract/page-engine";
import type { PdfSource, PdfSourceTextRun } from "@editor/engine-contract/pdf-source";
import { createPdfiumReader } from "@editor/engine-pdfium/create-pdfium-reader";
import { openPdflibWriter } from "@editor/engine-pdflib/create-pdflib-writer";
import { pdflibPageEngine } from "@editor/engine-pdflib/pdflib-page-engine";
import { extractText } from "@editor/engine-pdflib/testing/extract-text";
import { hasFetchedFonts, loadFontFromDisk } from "@editor/engine-pdflib/testing/load-font-from-disk";
import { pdfInSubsetFont } from "@editor/engine-pdflib/testing/pdf-in-subset-font";
import { openPdfiumWriter } from "@editor/engine-pdfium/create-pdfium-writer";
import { createPdfiumPageEngine } from "@editor/engine-pdfium/pdfium-page-engine";
import { loadPdfiumFromDisk } from "@editor/engine-pdfium/testing/load-pdfium-from-disk";

// What the core may count on from any writer, run against each of them: the sdk can pick either, and the editor must
// not tell which one it got. Text is read back with pdf.js (what) and the PDFium reader (where); paint, by drawing the
// exported page with PDFium and looking at its pixels.
const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../apps/host/public/sample.pdf", import.meta.url));
const SAMPLE_TEXT = [
  "Sample page 1",
  "This is a real PDF, rendered by pdfjs.",
  "Add text, highlight and undo over this background.",
];

type OpenWriter = (
  bytes: Uint8Array,
  source: PdfSource,
  onDegraded: (degradation: EngineDegradation) => void,
) => Promise<DocumentWriter>;

const WRITERS: [name: string, open: OpenWriter][] = [
  ["pdf-lib", (bytes, source, onDegraded) => openPdflibWriter({ bytes, source, loadFont: loadFontFromDisk, onDegraded })],
  [
    "PDFium",
    (bytes, source, onDegraded) =>
      openPdfiumWriter({
        bytes,
        source,
        loadModule: loadPdfiumFromDisk,
        loadFont: (fileName) => loadFontFromDisk({ file: fileName, upstream: "", bytes: 0 }),
        onDegraded,
      }),
  ],
];

const PAGE_ENGINES: [name: string, engine: PageEngine][] = [
  ["pdf-lib", pdflibPageEngine],
  ["PDFium", createPdfiumPageEngine(loadPdfiumFromDisk)],
];

const sampleBytes = () => new Uint8Array(readFileSync(SAMPLE_PDF_PATH));

async function readSource(bytes: Uint8Array): Promise<PdfSource> {
  const reader = await createPdfiumReader(bytes, { loadModule: loadPdfiumFromDisk });

  try {
    return await reader.readPdfSource();
  } finally {
    reader.close();
  }
}

/** The text list that leaves the page as the file has it. */
function unchanged(source: PdfSource, pageIndex = 0): PageText[] {
  return source.pageList[pageIndex]!.textRunList.map((run, sourceIndex) => ({
    sourceIndex,
    text: run.str,
    fontSize: run.fontSize,
    position: run.position,
  }));
}

async function runsOf(bytes: Uint8Array, pageIndex = 0): Promise<PdfSourceTextRun[]> {
  return (await readSource(bytes)).pageList[pageIndex]!.textRunList;
}

/** The colour PDFium draws at a point of the page, in view space at scale 1. */
async function pixelAt(bytes: Uint8Array, pageIndex: number, x: number, y: number): Promise<[number, number, number]> {
  const m = await loadPdfiumFromDisk();
  const heap = () => (m.pdfium as unknown as { HEAPU8: Uint8Array }).HEAPU8;
  const bytesPointer = m.pdfium.wasmExports.malloc(bytes.length);

  heap().set(bytes, bytesPointer);

  const document = m.FPDF_LoadMemDocument(bytesPointer, bytes.length, "");
  const page = m.FPDF_LoadPage(document, pageIndex);
  const width = Math.floor(m.FPDF_GetPageWidthF(page));
  const height = Math.floor(m.FPDF_GetPageHeightF(page));
  const bitmap = m.FPDFBitmap_Create(width, height, 1);

  m.FPDFBitmap_FillRect(bitmap, 0, 0, width, height, 0xffffffff);
  // FPDF_REVERSE_BYTE_ORDER: RGBA.
  m.FPDF_RenderPageBitmap(bitmap, page, 0, 0, width, height, 0, 0x10);

  const offset = m.FPDFBitmap_GetBuffer(bitmap) + (Math.floor(y) * width + Math.floor(x)) * 4;
  const pixel = heap().slice(offset, offset + 3);

  m.FPDFBitmap_Destroy(bitmap);
  m.FPDF_ClosePage(page);
  m.FPDF_CloseDocument(document);
  m.pdfium.wasmExports.free(bytesPointer);

  return [pixel[0]!, pixel[1]!, pixel[2]!];
}

/** The page's text items as pdf.js reads them, without the empty items it puts between lines. */
async function shownRuns(bytes: Uint8Array): Promise<string[]> {
  return (await extractText(bytes)).split("|").filter((item) => item.length > 0);
}

/** All the text of the first page in one string: a run set in two faces is two items to pdf.js. */
async function shownText(bytes: Uint8Array): Promise<string> {
  return (await extractText(bytes)).replaceAll("|", "");
}

async function faultOfRejection(promise: Promise<unknown>) {
  return promise.then(
    () => null,
    (error: unknown) => faultOf(error),
  );
}

describe.each(WRITERS)("the %s writer", (_name, openWriter) => {
  let bytes: Uint8Array;
  let source: PdfSource;
  let writer: DocumentWriter;
  let degradationList: EngineDegradation[];

  beforeAll(async () => {
    bytes = sampleBytes();
    source = await readSource(bytes);
  });

  const open = async () => {
    degradationList = [];
    writer = await openWriter(bytes, source, (degradation) => degradationList.push(degradation));

    return writer;
  };

  it("leaves the text as it is when the list is the file's own", async () => {
    await (await open()).renderPageText("page-1", unchanged(source));

    expect(await shownRuns(writer.getBytes())).toEqual(SAMPLE_TEXT);
  });

  it("changes a run's text where it stands, and keeps the rest", async () => {
    const textList = unchanged(source);

    textList[0] = { ...textList[0]!, text: "Edited title" };
    await (await open()).renderPageText("page-1", textList);

    const runList = await runsOf(writer.getBytes());
    const title = runList.find((run) => run.str === "Edited title");

    expect(runList.map((run) => run.str)).toEqual(["Edited title", ...SAMPLE_TEXT.slice(1)]);
    expect(title?.position.x).toBeCloseTo(textList[0].position.x, 0);
    expect(title?.position.y).toBeCloseTo(textList[0].position.y, 0);
  });

  it("removes a run no entry names", async () => {
    await (await open()).renderPageText("page-1", unchanged(source).slice(1));

    expect((await runsOf(writer.getBytes())).map((run) => run.str)).toEqual(SAMPLE_TEXT.slice(1));
  });

  it("draws a moved run at its new place", async () => {
    const textList = unchanged(source);
    const moved = { x: 120, y: 300 };

    textList[1] = { ...textList[1]!, position: moved };
    await (await open()).renderPageText("page-1", textList);

    const run = (await runsOf(writer.getBytes())).find((entry) => entry.str === SAMPLE_TEXT[1]);

    expect(run?.position.x).toBeCloseTo(moved.x, 0);
    expect(run?.position.y).toBeCloseTo(moved.y, 0);
    expect(run?.fontSize).toBeCloseTo(textList[1].fontSize, 1);
  });

  it("adds text, a line per line, 1.2 sizes apart", async () => {
    await (await open()).renderPageText("page-1", [
      ...unchanged(source),
      { sourceIndex: null, text: "Added one\nAdded two", fontSize: 14, position: { x: 50, y: 300 } },
    ]);

    const runList = await runsOf(writer.getBytes());
    const first = runList.find((run) => run.str === "Added one");
    const second = runList.find((run) => run.str === "Added two");

    expect(first?.position).toEqual({ x: expect.closeTo(50, 0), y: expect.closeTo(300, 0) });
    expect(second?.position.y).toBeCloseTo(300 + 14 * 1.2, 0);
  });

  it("goes back to the file's text when given the earlier list: undo", async () => {
    const textList = unchanged(source);

    await open();
    await writer.renderPageText("page-1", [{ ...textList[0]!, text: "Changed" }, ...textList.slice(1)]);
    await writer.renderPageText("page-1", textList);

    expect(await shownRuns(writer.getBytes())).toEqual(SAMPLE_TEXT);
  });

  it("keeps an edit on one page when another page changes", async () => {
    await open();
    await writer.renderPageText("page-1", [{ ...unchanged(source)[0]!, text: "First page edit" }]);
    await writer.renderPageText("page-2", [{ ...unchanged(source, 1)[0]!, text: "Second page edit" }]);

    expect((await runsOf(writer.getBytes(), 0)).map((run) => run.str)).toEqual(["First page edit"]);
    expect((await runsOf(writer.getBytes(), 1)).map((run) => run.str)).toEqual(["Second page edit"]);
  });

  it.skipIf(!hasFetchedFonts("arimo-regular.ttf"))("sets Cyrillic in a Helvetica run with a face that has it", async () => {
    const textList = unchanged(source);

    await (await open()).renderPageText("page-1", [{ ...textList[0]!, text: "Привіт, світ" }, ...textList.slice(1)]);

    const shown = await shownText(writer.getBytes());

    // Still drawn first, where the title was: a face swapped in keeps the run's place in the drawing order.
    expect(shown.startsWith("Привіт, світ")).toBe(true);
  });

  it.skipIf(!hasFetchedFonts("arimo-italic.ttf"))("sets letters the run's subset font lacks in another face, and says so without the text", async () => {
    const subsetBytes = await pdfInSubsetFont("Hello");
    const subsetSource = await readSource(subsetBytes);

    degradationList = [];
    writer = await openWriter(subsetBytes, subsetSource, (degradation) => degradationList.push(degradation));
    await writer.renderPageText("page-1", [{ ...unchanged(subsetSource)[0]!, text: "Hello Quinn" }]);

    expect(await shownText(writer.getBytes())).toBe("Hello Quinn");
    expect(degradationList).toEqual([
      {
        code: "font-fallback",
        facts: expect.objectContaining({
          font: expect.stringMatching(/^Arimo-Italic/),
          fallback: "Helvetica-Oblique",
          scripts: "latin",
          pageIndex: 0,
        }),
      },
    ]);
  });

  it.skipIf(!hasFetchedFonts("arimo-italic.ttf"))("says nothing when the run's own font has every letter", async () => {
    const subsetBytes = await pdfInSubsetFont("Hello");
    const subsetSource = await readSource(subsetBytes);

    degradationList = [];
    writer = await openWriter(subsetBytes, subsetSource, (degradation) => degradationList.push(degradation));
    await writer.renderPageText("page-1", [{ ...unchanged(subsetSource)[0]!, text: "Hell" }]);

    expect(degradationList).toEqual([]);
  });

  it("refuses a run the page does not have, and changes nothing", async () => {
    await open();

    const before = writer.getBytes();
    const fault = await faultOfRejection(
      writer.renderPageText("page-1", [{ sourceIndex: 99, text: "x", fontSize: 12, position: { x: 0, y: 0 } }]),
    );

    expect(fault).toMatchObject({ layer: "engine", code: "object-not-found" });
    expect(writer.getBytes()).toBe(before);
  });

  it("refuses letters no face it has can show, and changes nothing", async () => {
    await open();

    const before = writer.getBytes();
    const fault = await faultOfRejection(
      writer.renderPageText("page-1", [
        ...unchanged(source),
        { sourceIndex: null, text: "中文", fontSize: 12, position: { x: 50, y: 300 } },
      ]),
    );

    expect(["no-glyph", "font-unavailable"]).toContain(fault?.code);
    expect(fault?.facts.scripts).toBe("han");
    expect(writer.getBytes()).toBe(before);
  });

  it("measures the file's runs as the reader did, and added text as Helvetica sets it", async () => {
    const helvetica = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
    const [title] = unchanged(source);

    await open();
    expect(writer.measureText("page-1", title!)).toEqual({ width: source.pageList[0]!.textRunList[0]!.width, height: 20 });

    const added = writer.measureText("page-1", { sourceIndex: null, text: "Hello world", fontSize: 20, position: { x: 0, y: 0 } });

    expect(added.width).toBeCloseTo(helvetica.widthOfTextAtSize("Hello world", 20), 0);
    expect(added.height).toBe(24);
  });

  it("paints on the export only, in view space, turned about the centre it is given", async () => {
    const paint: PaintCommand[] = [
      { kind: "fill-rect", x: 100, y: 400, width: 50, height: 50, color: { r: 1, g: 0, b: 0 }, opacity: 1 },
      {
        kind: "path",
        pathData: "M100 520L300 520",
        stroke: { color: { r: 0, g: 0, b: 1 }, width: 6, opacity: 1, lineCap: "butt", lineJoin: "miter" },
        fill: null,
        blendMode: "normal",
      },
      // A wide bar turned a quarter: it stands upright about its centre (300, 425).
      {
        kind: "fill-rect",
        x: 250,
        y: 420,
        width: 100,
        height: 10,
        color: { r: 0, g: 1, b: 0 },
        opacity: 1,
        rotation: { angle: 90, center: { x: 300, y: 425 } },
      },
    ];

    await open();

    const before = writer.getBytes();
    const exported = await writer.save({ "page-1": paint });

    expect(writer.getBytes()).toBe(before);
    expect(await pixelAt(exported, 0, 125, 425)).toEqual([255, 0, 0]);
    expect(await pixelAt(exported, 0, 200, 520)).toEqual([0, 0, 255]);
    expect(await pixelAt(exported, 0, 300, 460)).toEqual([0, 255, 0]);
    expect(await pixelAt(exported, 0, 340, 425)).toEqual([255, 255, 255]);
    expect(await pixelAt(before, 0, 125, 425)).toEqual([255, 255, 255]);
  });
});

describe.each(PAGE_ENGINES)("the %s page engine", (_name, engine) => {
  it("counts, picks and joins pages", async () => {
    const bytes = sampleBytes();

    expect(await engine.countPages(bytes)).toBe(3);

    const picked = await engine.extractPages(bytes, [2, 0]);

    expect(await engine.countPages(picked)).toBe(2);
    expect(await extractText(picked)).toContain("Sample page 3");
    expect(await engine.countPages(await engine.concatDocuments([bytes, picked]))).toBe(5);
  });
});
