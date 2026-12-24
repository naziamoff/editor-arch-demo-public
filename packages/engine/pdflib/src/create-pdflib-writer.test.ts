import { PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { PageText } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import { readPageContent } from "./content-stream-io";
import { openPdflibWriter } from "./create-pdflib-writer";
import { readFontEncodings, showTextBytes, TEXT_SHOWING, tokenise } from "./pdf-syntax";

const PAGE_HEIGHT = 400;

/** What the reader would report for the given runs, top to bottom, 20pt apart. */
function sourceOf(bytes: Uint8Array, strList: string[], fontSize = 12): PdfSource {
  return {
    rawBytes: bytes,
    pageList: [
      {
        id: "page-1",
        width: 400,
        height: PAGE_HEIGHT,
        turn: 0,
        pdfPageHeight: PAGE_HEIGHT,
        textRunList: strList.map((str, index) => ({
          position: { x: 40, y: 40 + index * 20 },
          width: str.length * fontSize * 0.5,
          height: fontSize,
          fontSize,
          str,
        })),
      },
    ],
  };
}

/** Builds a one-page PDF whose page content is given verbatim; /F1 is Helvetica. */
async function pdfWithContent(content: string, formContent?: string): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const page = document.addPage([400, PAGE_HEIGHT]);
  const font = await document.embedFont(StandardFonts.Helvetica);
  const context = document.context;
  const fontDict = context.obj({ F1: font.ref });
  const resources = context.obj({ Font: fontDict });

  if (formContent !== undefined) {
    const form = context.stream(formContent, {
      Type: "XObject",
      Subtype: "Form",
      BBox: [0, 0, 400, PAGE_HEIGHT],
      Resources: { Font: { F1: font.ref } },
    });

    resources.set(PDFName.of("XObject"), context.obj({ Fm1: context.register(form) }));
  }

  page.node.set(PDFName.of("Resources"), resources);
  page.node.set(PDFName.of("Contents"), context.register(context.stream(content)));

  return document.save();
}

/** All text the page shows, decoded with the page's fonts: the page stream and its forms. */
async function shownText(bytes: Uint8Array): Promise<string> {
  const document = await PDFDocument.load(bytes);
  const page = document.getPage(0);
  const resources = page.node.Resources();
  const fonts = readFontEncodings(resources, document.context);
  const decodeStream = (content: Uint8Array, fontMap: typeof fonts): string => {
    let font = "";
    let out = "";

    for (const instruction of tokenise(content)) {
      if (instruction.operator === "Tf") font = instruction.operands[0]?.name ?? "";
      if (TEXT_SHOWING.has(instruction.operator)) {
        const encoding = fontMap.get(font) ?? fontMap.get(`/${font}`);

        out += `${encoding?.decode(showTextBytes(instruction)) ?? "?"}|`;
      }
    }

    return out;
  };
  let text = decodeStream(readPageContent(page), fonts);
  const xobjects = resources?.lookup(PDFName.of("XObject"));

  if (xobjects !== undefined && "entries" in xobjects) {
    for (const [, ref] of (xobjects as unknown as { entries(): [unknown, unknown][] }).entries()) {
      const form = document.context.lookup(ref as never) as unknown as { getContents(): Uint8Array; dict: never };

      text += decodeStream(form.getContents(), readFontEncodings(
        (form.dict as unknown as { lookup(name: PDFName): never }).lookup(PDFName.of("Resources")),
        document.context,
      ));
    }
  }

  return text;
}

/** The file's run `index` as `sourceOf` reports it, showing `text`: what the core sends for text the file has. */
function fileRun(index: number, text: string, fontSize = 12): PageText {
  return { sourceIndex: index, text, fontSize, position: { x: 40, y: 40 + index * 20 } };
}

function addedText(text: string): PageText {
  return { sourceIndex: null, text, fontSize: 14, position: { x: 50, y: 50 } };
}

describe("editing text the file already has", () => {
  it("finds a run by its text, not by its place in the stream", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (First) Tj ET BT /F1 12 Tf 40 320 Td (Second) Tj ET");
    // The reader reports only the second run: an ordinal match would edit "First".
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Second"]) });

    await writer.renderPageText("page-1", [fileRun(0, "Changed")]);

    expect(await shownText(writer.getBytes())).toBe("First|Changed|");
  });

  it("edits text set with TJ and kerning", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td [(He) -20 (llo) 300 (World)] TJ ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Hello World"]) });

    await writer.renderPageText("page-1", [fileRun(0, "Bye Quinn")]);

    expect((await shownText(writer.getBytes())).replace(/\|/g, "")).toBe("Bye Quinn");
  });

  it("edits text inside a form XObject", async () => {
    const bytes = await pdfWithContent("q /Fm1 Do Q", "BT /F1 12 Tf 40 340 Td (In a form) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["In a form"]) });

    await writer.renderPageText("page-1", [fileRun(0, "Edited")]);

    expect(await shownText(writer.getBytes())).toContain("Edited");
    expect(await shownText(writer.getBytes())).not.toContain("In a form");
  });

  it("shows the original content again when given the file's text as it was", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (Hello) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Hello"]) });

    await writer.renderPageText("page-1", [fileRun(0, "Hi")]);
    await writer.renderPageText("page-1", [fileRun(0, "Hello")]);

    expect(await shownText(writer.getBytes())).toBe("Hello|");
  });

  it("clears a run no entry names, and shows it again once named", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (Keep) Tj ET BT /F1 12 Tf 40 320 Td (Drop) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Keep", "Drop"]) });

    await writer.renderPageText("page-1", [fileRun(0, "Keep")]);

    expect(await shownText(writer.getBytes())).not.toContain("Drop");

    await writer.renderPageText("page-1", [fileRun(0, "Keep"), fileRun(1, "Drop")]);

    expect(await shownText(writer.getBytes())).toBe("Keep|Drop|");
  });

  it("moves a run: out of its operator, into the overlay at the new place", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (Move me) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Move me"]) });

    await writer.renderPageText("page-1", [{ ...fileRun(0, "Move me"), position: { x: 100, y: 100 } }]);

    const content = new TextDecoder("latin1").decode(readPageContent((await PDFDocument.load(writer.getBytes())).getPage(0)));

    expect(content).toContain("/EdOverlay 12 Tf 1 0 0 1 100 288 Tm (Move me) Tj");
  });

  it("refuses an edit it cannot place and leaves the page as it was", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (Hello) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Not in the file"]) });
    const before = writer.getBytes();

    await expect(writer.renderPageText("page-1", [fileRun(0, "x")])).rejects.toThrow(/not present in the content stream/);
    expect(writer.getBytes()).toBe(before);
  });

  it("measures a file run by the reader's box, and scales it when the text changes", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (Hello) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Hello"]) });

    expect(writer.measureText("page-1", fileRun(0, "Hello"))).toEqual({ width: 30, height: 12 });
    expect(writer.measureText("page-1", fileRun(0, "Hello Hello")).width).toBeGreaterThan(30);
  });
});

describe("adding text", () => {
  it("adds text in the overlay font, including letters the page's own font never used", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (abc) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["abc"]) });

    await writer.renderPageText("page-1", [fileRun(0, "abc"), addedText("Q")]);

    expect(await shownText(writer.getBytes())).toBe("abc|Q|");
  });
  it("turns text set sideways about its top-left corner as read", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (abc) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["abc"]) });

    await writer.renderPageText("page-1", [fileRun(0, "abc"), { ...addedText("Up"), position: { x: 100, y: 100 }, rotation: 90 }]);

    const content = new TextDecoder("latin1").decode(readPageContent((await PDFDocument.load(writer.getBytes())).getPage(0)));

    // A quarter turn clockwise about (100, 300), the corner in the PDF's own space.
    expect(content).toContain("q 0 -1 1 0 -200 400 cm\nBT 0 g\n/EdOverlay 14 Tf 1 0 0 1 100 286 Tm (Up) Tj\nET\nQ");
  });

  it("moves a file run into the overlay when only its turn changes", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (Turn me) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Turn me"]) });

    await writer.renderPageText("page-1", [{ ...fileRun(0, "Turn me"), rotation: 270 }]);

    const content = new TextDecoder("latin1").decode(readPageContent((await PDFDocument.load(writer.getBytes())).getPage(0)));

    expect(content).toContain("cm\nBT 0 g\n/EdOverlay 12 Tf");
    // Its operator in the file shows nothing now, as for any moved run.
    expect(await shownText(writer.getBytes())).toBe("|Turn me|");
  });
});

describe("why the writer refuses", () => {
  it("names the reason, the font file and the scripts when a font the edit needs cannot be loaded, without its text", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (Hello) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["Hello"]) });
    const before = writer.getBytes();

    const error = await writer.renderPageText("page-1", [fileRun(0, "Hello Привіт")]).catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      fault: { code: "font-unavailable", facts: { font: "arimo-regular.ttf", scripts: "latin,cyrillic" } },
    });
    expect(JSON.stringify((error as { fault: unknown }).fault)).not.toContain("Привіт");
    expect(writer.getBytes()).toBe(before);
  });

  it("names the reason and the scripts of added text whose font cannot be loaded", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (abc) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["abc"]) });

    await expect(writer.renderPageText("page-1", [fileRun(0, "abc"), addedText("Привіт")])).rejects.toMatchObject({
      fault: { code: "font-unavailable", facts: { scripts: "cyrillic" } },
    });
  });

  it("names a file run it does not have", async () => {
    const bytes = await pdfWithContent("BT /F1 12 Tf 40 340 Td (abc) Tj ET");
    const writer = await openPdflibWriter({ bytes, source: sourceOf(bytes, ["abc"]) });

    await expect(writer.renderPageText("page-1", [fileRun(5, "abc")])).rejects.toMatchObject({
      fault: { code: "object-not-found" },
    });
  });
});

/** A one-page PDF in a subset font that has only the letters of "Hello": what most producers embed. */
async function pdfInSubsetFont(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const page = document.addPage([400, PAGE_HEIGHT]);
  const context = document.context;
  const toUnicode = context.stream(
    [
      "/CIDInit /ProcSet findresource begin 12 dict begin begincmap",
      "1 begincodespacerange <00> <FF> endcodespacerange",
      "4 beginbfchar <48> <0048> <65> <0065> <6C> <006C> <6F> <006F> endbfchar",
      "endcmap CMapName currentdict /CMap defineresource pop end end",
    ].join("\n"),
  );
  const font = context.obj({
    Type: "Font",
    Subtype: "TrueType",
    BaseFont: "ABCDEF+Lato-Italic",
    ToUnicode: context.register(toUnicode),
  });

  page.node.set(PDFName.of("Resources"), context.obj({ Font: { F1: context.register(font) } }));
  page.node.set(PDFName.of("Contents"), context.register(context.stream("BT /F1 12 Tf 40 340 Td (Hello) Tj ET")));

  return document.save();
}

describe("what the writer does worse than asked", () => {
  it("tells which font fell back to which standard face, without the text", async () => {
    const bytes = await pdfInSubsetFont();
    const degradationList: unknown[] = [];
    const writer = await openPdflibWriter({
      bytes,
      source: sourceOf(bytes, ["Hello"]),
      onDegraded: (degradation) => degradationList.push(degradation),
    });

    await writer.renderPageText("page-1", [fileRun(0, "Hello Quinn")]);

    expect(degradationList).toEqual([
      {
        code: "font-fallback",
        facts: { engine: "pdflib", font: "Lato-Italic", fallback: "Helvetica-Oblique", scripts: "latin", pageIndex: 0 },
      },
    ]);
  });

  it("tells nothing when the run's own font has every letter", async () => {
    const bytes = await pdfInSubsetFont();
    const degradationList: unknown[] = [];
    const writer = await openPdflibWriter({
      bytes,
      source: sourceOf(bytes, ["Hello"]),
      onDegraded: (degradation) => degradationList.push(degradation),
    });

    await writer.renderPageText("page-1", [fileRun(0, "Hell")]);

    expect(degradationList).toEqual([]);
  });
});
