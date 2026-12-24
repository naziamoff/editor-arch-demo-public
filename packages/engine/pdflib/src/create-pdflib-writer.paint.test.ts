import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { FillRectPaint, PaintCommand, PathPaint } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import { readPageContent } from "./content-stream-io";
import { openPdflibWriter } from "./create-pdflib-writer";

const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../../apps/host/public/sample.pdf", import.meta.url));
const YELLOW_FILL = "1 1 0 rg";
// pdf-lib writes the colour operands of #2f7bff as rgb fractions; "RG" sets the stroke colour, "rg" the fill.
const BLUE_STROKE = /0\.18\d* 0\.48\d* 1 RG/g;
const BLUE_FILL = /0\.18\d* 0\.48\d* 1 rg/g;
const BLUE = { r: 47 / 255, g: 123 / 255, b: 1 };

const yellowRect: FillRectPaint = {
  kind: "fill-rect",
  x: 10,
  y: 10,
  width: 50,
  height: 20,
  color: { r: 1, g: 1, b: 0 },
  opacity: 0.45,
};

const blueBox: PathPaint = {
  kind: "path",
  pathData: "M40 60L160 60L160 110L40 110Z",
  stroke: { color: BLUE, width: 2, opacity: 1, lineCap: "round", lineJoin: "miter" },
  fill: null,
  blendMode: "normal",
};

const curve: PathPaint = {
  ...blueBox,
  pathData: "M40 60C50 70 60 70 80 60",
  stroke: { ...blueBox.stroke, width: 15, opacity: 0.4, lineJoin: "round" },
  blendMode: "multiply",
};

function loadSampleBytes(): Uint8Array {
  return new Uint8Array(readFileSync(SAMPLE_PDF_PATH));
}

async function firstPageContent(bytes: Uint8Array): Promise<string> {
  const page = (await PDFDocument.load(bytes)).getPages()[0];

  if (page === undefined) throw new Error("exported PDF has no pages");

  return new TextDecoder("latin1").decode(readPageContent(page));
}

async function exportWith(commandList: PaintCommand[]): Promise<string> {
  const writer = await openPdflibWriter({ bytes: loadSampleBytes() });

  return firstPageContent(await writer.save({ "page-1": commandList }, {}));
}

describe("paint on export", () => {
  it("paints over an export copy and leaves the live bytes alone, so export can repeat", async () => {
    const writer = await openPdflibWriter({ bytes: loadSampleBytes() });
    const bytesBefore = writer.getBytes();
    const paint = { "page-1": [yellowRect] };

    expect((await firstPageContent(await writer.save(paint, {}))).split(YELLOW_FILL).length - 1).toBe(1);
    expect((await firstPageContent(await writer.save(paint, {}))).split(YELLOW_FILL).length - 1).toBe(1);
    expect(writer.getBytes()).toBe(bytesBefore);
    expect(await firstPageContent(await writer.save({}, {}))).not.toContain(YELLOW_FILL);
  });

  it("strokes a path only, with no fill, when it has none", async () => {
    const content = await exportWith([blueBox]);

    expect(content.match(BLUE_STROKE)?.length).toBe(1);
    expect(content).not.toMatch(BLUE_FILL);
    // Opaque and normal: no graphics state added.
    expect(content).not.toMatch(/\/GS-\d+ gs/);
  });

  it("fills a path that has a fill", async () => {
    const content = await exportWith([{ ...blueBox, fill: BLUE }]);

    expect(content.match(BLUE_FILL)?.length).toBe(1);
  });

  it("keeps a cubic curve as the PDF's own curve, with round joins, see-through and multiplied", async () => {
    const content = await exportWith([curve]);

    expect(content).toMatch(/ c\n/);
    expect(content).toContain("1 j");
    expect(content).toContain("15 w");
    expect(content).toMatch(/\/GS-\d+ gs/);
  });

  it("turns a rotated command in a graphics state of its own, and leaves an unturned one without", async () => {
    const turned = await exportWith([{ ...blueBox, rotation: { angle: 90, center: { x: 100, y: 85 } } }]);

    // Clockwise as seen is -90° in user space: cos 0, sin -1.
    expect(turned).toMatch(/q\n-?0 -1 1 -?0 [\d.-]+ [\d.-]+ cm\n/);
    expect((await exportWith([blueBox])).match(/ cm\n/g)?.length).toBe(turned.match(/ cm\n/g)!.length - 1);
  });

  it("keeps the paint when text was edited before the export", async () => {
    const bytes = loadSampleBytes();
    const source: PdfSource = {
      rawBytes: bytes,
      pageList: [
        {
          id: "page-1",
          width: 400,
          height: 400,
          turn: 0,
          pdfPageHeight: 400,
          textRunList: [{ position: { x: 40, y: 40 }, width: 130, height: 20, fontSize: 20, str: "Sample page 1" }],
        },
      ],
    };
    const writer = await openPdflibWriter({ bytes, source });

    await writer.renderPageText("page-1", [{ sourceIndex: 0, text: "Hi", fontSize: 20, position: { x: 40, y: 40 } }]);

    expect(await firstPageContent(await writer.save({ "page-1": [yellowRect] }, {}))).toContain(YELLOW_FILL);
  });
});
