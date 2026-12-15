import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { createDocumentSession, type DocumentSession } from "@editor/document/model/document-session";
import type { DocumentPrimitive } from "@editor/document/model/primitive";
import type { DocumentWriter } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import { readPageContent } from "@editor/engine-writer/content-stream-io";
import { openPdflibWriter } from "@editor/engine-writer/create-pdflib-writer";
import { openWriterOverChannel } from "@editor/engine-writer/testing/open-writer-over-channel";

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

type OpenWriter = (options: { bytes: Uint8Array; source: PdfSource }) => Promise<DocumentWriter>;

async function openSampleSession(openWriter: OpenWriter): Promise<DocumentSession> {
  const bytes = new Uint8Array(readFileSync(SAMPLE_PDF_PATH));
  const source = sampleSource(bytes);

  return createDocumentSession({ writer: await openWriter({ bytes, source }), source });
}

async function pageContent(bytes: Uint8Array, pageIndex: number): Promise<string> {
  const page = (await PDFDocument.load(bytes)).getPages()[pageIndex];

  if (page === undefined) throw new Error(`exported PDF has no page ${pageIndex + 1}`);

  return new TextDecoder("latin1").decode(readPageContent(page));
}

// The same checks with the writer on this thread and with the one the editor runs in a worker.
describe.each<[string, OpenWriter]>([
  ["on this thread", openPdflibWriter],
  ["behind the worker protocol", openWriterOverChannel],
])("document session with the real writer %s", (_name, openWriter) => {
  it("exports every mark type the session holds, and drops the ones undone", async () => {
    const session = await openSampleSession(openWriter);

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

  it("exports a signature as vector paths, not an image, and drops it once removed", async () => {
    const session = await openSampleSession(openWriter);

    await session.applyChange(applyList, [
      {
        kind: "insert-mark-object",
        pageId: "page-2",
        mark: {
          type: "signature",
          position: { x: 60, y: 300 },
          width: 110,
          height: 44,
          role: "signature",
          drawing: {
            width: 250,
            height: 100,
            color: "#2f55d4",
            strokeList: [{ pointList: [{ x: 0, y: 90 }, { x: 60, y: 0 }, { x: 120, y: 90 }, { x: 250, y: 40 }], width: 5 }],
            outlineList: [[{ x: 150, y: 60 }, { x: 200, y: 60 }, { x: 200, y: 100 }, { x: 150, y: 100 }]],
          },
        },
      },
    ]);

    const bytes = await session.exportBytes();
    const content = await pageContent(bytes, 1);
    const signatureId = session.getSnapshot().pageById["page-2"]?.objectList.find((pageObject) => pageObject.type === "signature")?.id;

    // The outline is filled and the line stroked in the signature's blue; no image is drawn.
    expect(content).toMatch(/0\.18\d* 0\.33\d* 0\.83\d* rg/);
    expect(content).toMatch(/0\.18\d* 0\.33\d* 0\.83\d* RG/);
    expect(content).toMatch(/\bf\b/);
    expect(content).toMatch(/\bS\b/);
    expect(content).not.toContain(" Do");
    expect(signatureId).toBeDefined();

    await session.applyChange(applyList, [{ kind: "remove-object", pageId: "page-2", objectId: signatureId ?? "" }]);

    expect(await pageContent(await session.exportBytes(), 1)).not.toMatch(/0\.18\d* 0\.33\d* 0\.83\d* (rg|RG)/);

    await session.undo();

    expect(await pageContent(await session.exportBytes(), 1)).toMatch(/0\.18\d* 0\.33\d* 0\.83\d* rg/);
  });

  it("puts initials on every page in one change, and one undo takes them all away", async () => {
    const session = await openSampleSession(openWriter);
    const { pageIdList } = session.getSnapshot();
    const initialsInk = /0\.46\d* 0\.30\d* 1 RG/;

    await session.applyChange(
      applyList,
      pageIdList.map((pageId) => ({
        kind: "insert-mark-object" as const,
        pageId,
        mark: {
          type: "signature" as const,
          position: { x: 500, y: 760 },
          width: 56,
          height: 28,
          role: "initials" as const,
          drawing: {
            width: 40,
            height: 20,
            color: "#774fff",
            strokeList: [{ pointList: [{ x: 0, y: 20 }, { x: 10, y: 0 }, { x: 20, y: 20 }, { x: 40, y: 0 }], width: 3 }],
            outlineList: [],
          },
        },
      })),
    );

    const bytes = await session.exportBytes();

    expect(pageIdList.length).toBeGreaterThan(1);

    for (const pageIndex of pageIdList.keys()) expect(await pageContent(bytes, pageIndex)).toMatch(initialsInk);

    await session.undo();

    const undoneBytes = await session.exportBytes();

    for (const pageIndex of pageIdList.keys()) expect(await pageContent(undoneBytes, pageIndex)).not.toMatch(initialsInk);
  });

  it("undoes a text edit back to the page the file had, and redoes it", async () => {
    const session = await openSampleSession(openWriter);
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
    const session = await openSampleSession(openWriter);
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
