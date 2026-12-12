import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { createDocumentSession, type DocumentSession } from "@editor/document/model/document-session";
import type { DocumentPrimitive } from "@editor/document/model/primitive";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import { readPageContent } from "@editor/engine-writer/content-stream-io";
import { openPdflibWriter } from "@editor/engine-writer/create-pdflib-writer";

// The core keeps the document and its history; the writer only sets text and paints. These check the two together,
// as the sdk wires them, on the bundled sample: three pages, each with one 20 pt run "Sample page N".
const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../apps/host/public/sample.pdf", import.meta.url));

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };

function sampleSource(bytes: Uint8Array): PdfSource {
  return {
    rawBytes: bytes,
    pageList: [1, 2, 3].map((pageNumber) => ({
      id: `page-${pageNumber}`,
      width: 420,
      height: 594,
      pdfPageHeight: 594,
      textRunList: [{ position: { x: 40, y: 34 }, width: 130, height: 20, fontSize: 20, str: `Sample page ${pageNumber}` }],
    })),
  };
}

async function openSampleSession(): Promise<DocumentSession> {
  const bytes = new Uint8Array(readFileSync(SAMPLE_PDF_PATH));
  const source = sampleSource(bytes);

  return createDocumentSession({ writer: await openPdflibWriter({ bytes, source }), source });
}

async function pageContent(bytes: Uint8Array, pageIndex: number): Promise<string> {
  const page = (await PDFDocument.load(bytes)).getPages()[pageIndex];

  if (page === undefined) throw new Error(`exported PDF has no page ${pageIndex + 1}`);

  return new TextDecoder("latin1").decode(readPageContent(page));
}

describe("document session with the real writer", () => {
  it("exports every mark type the session holds, and drops the ones undone", async () => {
    const session = await openSampleSession();

    await session.applyChange(applyList, [
      {
        kind: "insert-mark-object",
        pageId: "page-1",
        mark: { type: "highlight", position: { x: 10, y: 10 }, width: 50, height: 20, color: "#ffff00" },
      },
      {
        kind: "insert-mark-object",
        pageId: "page-1",
        mark: {
          type: "shape",
          position: { x: 40, y: 60 },
          shapeKind: "rect",
          start: { x: 0, y: 0 },
          end: { x: 120, y: 50 },
          strokeColor: "#2f7bff",
          fillColor: null,
          strokeWidth: 2,
          cornerRadius: 4,
        },
      },
    ]);
    await session.applyChange(applyList, [
      {
        kind: "insert-mark-object",
        pageId: "page-1",
        mark: {
          type: "ink",
          position: { x: 40, y: 60 },
          brush: "highlighter",
          pointList: [{ x: 0, y: 0 }, { x: 20, y: 10 }, { x: 40, y: 0 }],
          color: "#16a34a",
          width: 3,
          opacity: 100,
        },
      },
    ]);

    const content = await pageContent(await session.exportBytes(), 0);

    expect(content).toContain("1 1 0 rg");
    expect(content).toMatch(/0\.18\d* 0\.48\d* 1 RG/);
    expect(content).toMatch(/0\.08\d* 0\.63\d* 0\.29\d* RG/);
    expect(content).toContain("15 w");

    await session.undo();

    const contentAfterUndo = await pageContent(await session.exportBytes(), 0);

    expect(contentAfterUndo).not.toMatch(/0\.08\d* 0\.63\d* 0\.29\d* RG/);
    expect(contentAfterUndo).toContain("1 1 0 rg");
  });

  it("undoes a text edit back to the page the file had, and redoes it", async () => {
    const session = await openSampleSession();
    const original = await pageContent(await session.exportBytes(), 0);
    const objectId = session.getSnapshot().pageById["page-1"]?.objectList[0]?.id ?? "";

    await session.applyChange(applyList, [{ kind: "edit-text-object", pageId: "page-1", objectId, text: "Changed" }]);
    const edited = await pageContent(await session.exportBytes(), 0);

    expect(edited).not.toBe(original);

    await session.undo();

    expect(await pageContent(await session.exportBytes(), 0)).toBe(original);
    expect(session.getSnapshot().pageById["page-1"]?.objectList).toMatchObject([{ id: objectId, text: "Sample page 1" }]);

    await session.redo();

    expect(await pageContent(await session.exportBytes(), 0)).toBe(edited);
  });

  it("leaves the document, the file and the history as they were when the writer refuses part of a change", async () => {
    const session = await openSampleSession();
    const original = await pageContent(await session.exportBytes(), 0);
    const snapshotBefore = session.getSnapshot();
    const objectId = snapshotBefore.pageById["page-1"]?.objectList[0]?.id ?? "";

    // Page 1 can be rebuilt; page 2 cannot: without a font loader the writer has nothing to set Cyrillic in.
    await expect(
      session.applyChange(applyList, [
        { kind: "edit-text-object", pageId: "page-1", objectId, text: "Changed" },
        { kind: "insert-text-object", pageId: "page-2", position: { x: 40, y: 100 }, text: "Привіт", fontSize: 14 },
      ]),
    ).rejects.toMatchObject({ failure: { reason: "font-unavailable" } });

    expect(session.getSnapshot()).toBe(snapshotBefore);
    expect(await pageContent(await session.exportBytes(), 0)).toBe(original);
  });
});
