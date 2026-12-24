import { PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { PageText } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import { openPdflibWriter } from "./create-pdflib-writer";
import { extractText } from "./testing/extract-text";
import { hasFetchedFonts, loadFontFromDisk } from "./testing/load-font-from-disk";

const PAGE_HEIGHT = 400;

/** A one-page PDF with one line of text in a standard font, resource name /F1. */
async function pdfWithLine(text: string, font: StandardFonts = StandardFonts.Helvetica): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const page = document.addPage([400, PAGE_HEIGHT]);
  const ref = (await document.embedFont(font)).ref;

  page.node.set(PDFName.of("Resources"), document.context.obj({ Font: { F1: ref } }));
  page.node.set(PDFName.of("Contents"), document.context.register(document.context.stream(`BT /F1 12 Tf 40 340 Td (${text}) Tj ET`)));

  return document.save();
}

function sourceOf(bytes: Uint8Array, text: string): PdfSource {
  return {
    rawBytes: bytes,
    pageList: [
      {
        id: "page-1",
        width: 400,
        height: PAGE_HEIGHT,
        turn: 0,
        pdfPageHeight: PAGE_HEIGHT,
        textRunList: [{ position: { x: 40, y: 48 }, width: text.length * 6, height: 12, fontSize: 12, str: text }],
      },
    ],
  };
}

/** The file's one line, as the core describes it: run 0 in its own place, showing `text`. */
function fileLine(text: string): PageText {
  return { sourceIndex: 0, text, fontSize: 12, position: { x: 40, y: 48 } };
}

function addedText(text: string, position = { x: 50, y: 50 }, fontSize = 14): PageText {
  return { sourceIndex: null, text, fontSize, position };
}

async function openWithLine(text: string, font?: StandardFonts) {
  const bytes = await pdfWithLine(text, font);

  return openPdflibWriter({ bytes, source: sourceOf(bytes, text), loadFont: loadFontFromDisk });
}

async function pageFontNames(bytes: Uint8Array): Promise<string[]> {
  const fonts = (await PDFDocument.load(bytes)).getPage(0).node.Resources()?.lookup(PDFName.of("Font"));

  return fonts === undefined ? [] : (fonts as unknown as { keys(): PDFName[] }).keys().map((key) => key.decodeText());
}

/** pdf.js splits a line where the face changes; the reader joins the pieces back the same way. */
async function readBack(bytes: Uint8Array): Promise<string> {
  return (await extractText(bytes)).replaceAll("|", "").normalize("NFKC");
}

const LATIN_LIKE = ["arimo-regular.ttf", "arimo-bold.ttf", "tinos-bold.ttf"];

describe.skipIf(!hasFetchedFonts(...LATIN_LIKE))("editing text the document's font cannot show", () => {
  it("sets Cyrillic in Arimo, the face made to Helvetica's widths, and the reader reads it back", async () => {
    const writer = await openWithLine("Hello");

    await writer.renderPageText("page-1", [fileLine("Привіт світ")]);

    const bytes = writer.getBytes();

    expect(await readBack(bytes)).toBe("Привіт світ");
    expect(await pageFontNames(bytes)).toContain("EdSub-arimo-regular");
  });

  it("keeps the run's weight and family: bold Times takes bold Tinos", async () => {
    const writer = await openWithLine("Title", StandardFonts.TimesRomanBold);

    await writer.renderPageText("page-1", [fileLine("Заголовок")]);

    expect(await pageFontNames(writer.getBytes())).toContain("EdSub-tinos-bold");
    expect(await readBack(writer.getBytes())).toBe("Заголовок");
  });

  it("sets only the letters WinAnsi lacks in the substitute: Polish keeps the standard face for the rest", async () => {
    const writer = await openWithLine("Lodz");

    await writer.renderPageText("page-1", [fileLine("Łódź")]);

    expect(await readBack(writer.getBytes())).toBe("Łódź");
  });

  it("adds more text in a face it already embedded, after a save added composite glyphs to the subset", async () => {
    const writer = await openWithLine("Hello");

    // "й" is composite in Arimo: the first save adds its parts to the subset.
    await writer.renderPageText("page-1", [fileLine("Привіт, світе й")]);
    await writer.renderPageText("page-1", [
      fileLine("Привіт, світе й"),
      addedText("Новий текст ü Łódź", { x: 50, y: 200 }, 16),
    ]);

    expect(await readBack(writer.getBytes())).toBe("Привіт, світе йНовий текст ü Łódź");
  });

  it("goes back to the original line when asked for it, after exporting the edited one", async () => {
    const writer = await openWithLine("Hello");
    await writer.renderPageText("page-1", [fileLine("Привіт")]);

    expect(await readBack(await writer.save({}, {}))).toBe("Привіт");

    await writer.renderPageText("page-1", [fileLine("Hello")]);

    expect(await readBack(writer.getBytes())).toBe("Hello");
  });
});

describe.skipIf(!hasFetchedFonts("noto-sans-regular.ttf"))("letters no catalogue face has", () => {
  it("refuses an emoji with no-glyph instead of drawing an empty box", async () => {
    const writer = await openWithLine("Hello");

    await expect(
      writer.renderPageText("page-1", [fileLine("ok 👍")]),
    ).rejects.toMatchObject({ fault: { code: "no-glyph" } });
  });
});

describe.skipIf(
  !hasFetchedFonts("arimo-regular.ttf", "noto-sans-arabic-regular.ttf", "noto-sans-sc-regular.ttf", "noto-sans-devanagari-regular.ttf"),
)(
  "adding text in other scripts",
  () => {
    const insert = async (text: string) => {
      const writer = await openWithLine("abc");

      await writer.renderPageText("page-1", [fileLine("abc"), addedText(text)]);

      return writer;
    };

    it("adds Cyrillic next to Latin, each in its own face, and measures it with the face it is set in", async () => {
      const writer = await insert("Hi Привіт");
      const bytes = writer.getBytes();

      expect(await readBack(bytes)).toBe("abcHi Привіт");
      expect(await pageFontNames(bytes)).toEqual(expect.arrayContaining(["EdOverlay", "EdSub-arimo-regular"]));
      expect(writer.measureText("page-1", addedText("Привіт", { x: 0, y: 0 })).width).not.toBe([..."Привіт"].length * 14 * 0.55);
    });

    it("adds Arabic, shaped and drawn right to left", async () => {
      const writer = await insert("سلام");

      expect(await readBack(writer.getBytes())).toBe("abcسلام");
    });

    it("adds Hindi, shaped by fontkit's Indic shaper", async () => {
      const writer = await insert("नमस्ते");

      expect(await pageFontNames(writer.getBytes())).toContain("EdSub-noto-sans-devanagari-regular");
    });

    it("adds Chinese", async () => {
      const writer = await insert("你好");

      expect(await readBack(writer.getBytes())).toBe("abc你好");
    });
  },
);
