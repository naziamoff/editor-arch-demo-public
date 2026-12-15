import { PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { DocumentWriter, PageText } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import { openPdflibWriter } from "../create-pdflib-writer";
import { extractText } from "../testing/extract-text";
import { hasFetchedFonts, loadFontFromDisk } from "../testing/load-font-from-disk";
import { openWriterOverChannel } from "../testing/open-writer-over-channel";

const PAGE_HEIGHT = 400;

/** A one-page PDF with one line of Helvetica text, resource name /F1. */
async function pdfWithLine(text: string): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const page = document.addPage([400, PAGE_HEIGHT]);
  const ref = (await document.embedFont(StandardFonts.Helvetica)).ref;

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
        pdfPageHeight: PAGE_HEIGHT,
        textRunList: [{ position: { x: 40, y: 48 }, width: text.length * 6, height: 12, fontSize: 12, str: text }],
      },
    ],
  };
}

function fileLine(text: string): PageText {
  return { sourceIndex: 0, text, fontSize: 12, position: { x: 40, y: 48 } };
}

function addedText(text: string, fontSize = 14): PageText {
  return { sourceIndex: null, text, fontSize, position: { x: 50, y: 50 } };
}

/** The same file opened by the writer on this thread and by the one behind the worker protocol. */
async function openBoth(text: string): Promise<{ local: DocumentWriter; remote: DocumentWriter }> {
  const bytes = await pdfWithLine(text);
  const options = { bytes, source: sourceOf(bytes, text), loadFont: loadFontFromDisk };

  return { local: await openPdflibWriter(options), remote: await openWriterOverChannel(options) };
}

/** The `failure` an engine error carries, as the core reads it; null for anything else. */
function engineFailureOf(cause: unknown): unknown {
  return cause instanceof Error && "failure" in cause ? cause.failure : null;
}

function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error("expected a rejection");
    },
    (cause: unknown) => cause,
  );
}

describe("the writer behind the worker protocol", () => {
  it("rebuilds a page to the same text the writer on this thread sets, and hands the bytes back", async () => {
    const { local, remote } = await openBoth("Hello");
    const textList = [fileLine("Hello world"), addedText("Added")];
    const bytesBefore = remote.getBytes();

    const localBounds = await local.renderPageText("page-1", textList);
    const remoteBounds = await remote.renderPageText("page-1", textList);

    expect(remoteBounds).toEqual(localBounds);
    expect(remote.getBytes()).not.toBe(bytesBefore);
    expect(await extractText(remote.getBytes())).toBe(await extractText(local.getBytes()));
    expect(await extractText(remote.getBytes())).toContain("Hello world");
  });

  it("measures text exactly as the writer itself does", async () => {
    const { local, remote } = await openBoth("Hello");

    for (const text of [fileLine("Hello"), fileLine("Hello there"), addedText("Some added text", 18), { ...fileLine("Hi"), position: { x: 90, y: 90 } }]) {
      expect(await remote.measureText("page-1", text)).toEqual(await local.measureText("page-1", text));
    }
  });

  it("passes a refusal on with its failure, and keeps the bytes it had", async () => {
    const { remote } = await openBoth("Hello");
    const bytesBefore = remote.getBytes();
    const cause = await rejectionOf(remote.renderPageText("page-1", [{ ...fileLine("Hello"), sourceIndex: 7 }]));

    expect(engineFailureOf(cause)).toEqual({ reason: "object-not-found" });
    expect(remote.getBytes()).toBe(bytesBefore);
  });

  it("refuses to measure on a page the file does not have, as the writer itself does", async () => {
    const { local, remote } = await openBoth("Hello");
    const failureOf = async (writer: DocumentWriter) => engineFailureOf(await rejectionOf(writer.measureText("page-2", addedText("x"))));

    expect(await failureOf(remote)).toEqual({ reason: "page-not-found" });
    expect(await failureOf(remote)).toEqual(await failureOf(local));
  });

  it("saves the current file with the paint over it", async () => {
    const { remote } = await openBoth("Hello");

    await remote.renderPageText("page-1", [fileLine("Hello again")]);

    const saved = await remote.save({
      "page-1": [{ kind: "fill-rect", x: 10, y: 10, width: 20, height: 20, color: { r: 1, g: 1, b: 0 }, opacity: 0.5 }],
    });

    expect((await PDFDocument.load(saved)).getPageCount()).toBe(1);
    expect(await extractText(saved)).toContain("Hello again");
  });

  it("refuses every call once closed", async () => {
    const { remote } = await openBoth("Hello");

    remote.close();

    expect(engineFailureOf(await rejectionOf(remote.renderPageText("page-1", [fileLine("Hi")])))).toEqual({ reason: "internal" });
  });

  it("refuses to open bytes that are not a PDF, as the writer itself does", async () => {
    const bytes = new TextEncoder().encode("not a pdf");
    const source: PdfSource = { rawBytes: bytes, pageList: [] };

    await expect(openWriterOverChannel({ bytes, source })).rejects.toThrow();
    await expect(openPdflibWriter({ bytes, source })).rejects.toThrow();
  });
});

describe.skipIf(!hasFetchedFonts("arimo-regular.ttf"))("the worker writer with a catalogue face", () => {
  it("measures in the face it loaded, once the rebuild that loaded it settles", async () => {
    const { local, remote } = await openBoth("Hello");
    const cyrillic = addedText("Привіт світ");
    const estimate = Math.max(1, [..."Привіт світ"].length * 14 * 0.55);

    // Before any rebuild neither has the face: both estimate.
    expect(await remote.measureText("page-1", cyrillic)).toEqual(await local.measureText("page-1", cyrillic));

    await local.renderPageText("page-1", [fileLine("Hello"), cyrillic]);

    const [, setBounds] = await remote.renderPageText("page-1", [fileLine("Hello"), cyrillic]);
    const measured = await remote.measureText("page-1", cyrillic);

    expect(setBounds).toEqual(measured);
    expect(measured).toEqual(await local.measureText("page-1", cyrillic));
    expect(measured.width).not.toBe(estimate);
    expect(await extractText(remote.getBytes())).toBe(await extractText(local.getBytes()));
  });
});
