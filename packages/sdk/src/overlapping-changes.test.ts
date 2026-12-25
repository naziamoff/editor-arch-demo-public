import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import type { DocumentPrimitive } from "@editor/document/model/primitive";
import { readPageContent } from "@editor/engine-pdflib/content-stream-io";
import { openLikeTheEditor, openReader } from "./testing/open-like-the-editor";

// Requests that overlap, with the real reader and writer: nothing here waits for one before asking for the next.
const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../apps/host/public/sample.pdf", import.meta.url));
const TITLE_ID = "pdf-text-1-0";
const HIGHLIGHT_FILL = "1 1 0 rg";

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };
const highlight: DocumentPrimitive = {
  kind: "insert-mark-object",
  pageId: "page-1",
  mark: { type: "highlight", position: { x: 10, y: 10 }, width: 50, height: 20, color: "#ffff00" },
};

function editTitle(text: string): DocumentPrimitive {
  return { kind: "edit-text-object", pageId: "page-1", objectId: TITLE_ID, text };
}

function openSample() {
  return openLikeTheEditor(new Uint8Array(readFileSync(SAMPLE_PDF_PATH)));
}

/** The first page of an exported file: its first text, and whether the highlight is painted on it. */
async function readFirstPage(bytes: Uint8Array) {
  const [page] = (await PDFDocument.load(bytes)).getPages();

  if (page === undefined) throw new Error("the exported file has no pages");

  const [readPage] = (await (await openReader(bytes)).readPdfSource()).pageList;

  return { title: readPage?.textRunList[0]?.str, highlighted: new TextDecoder("latin1").decode(readPageContent(page)).includes(HIGHLIGHT_FILL) };
}

describe("an export that overlaps changes", () => {
  it("holds the text edit and the highlight asked for before it, and not the undo asked for after it", async () => {
    const { session } = await openSample();
    const edit = session.submitChange(applyList, [editTitle("Changed")]);
    const mark = session.submitChange(applyList, [highlight]);
    const exported = session.exportBytes();
    const undone = session.undo();

    await Promise.all([edit, mark, undone]);

    expect(await readFirstPage(await exported)).toEqual({ title: "Changed", highlighted: true });
    // The undo took back the edit, confirmed last; the highlight stays.
    expect(await readFirstPage(await session.exportBytes())).toEqual({ title: "Sample page 1", highlighted: true });
  });

  it("does not hold a text edit whose rebuild started while the file was being made", async () => {
    const { session } = await openSample();

    await session.submitChange(applyList, [highlight]);

    const exported = session.exportBytes();
    const edit = session.submitChange(applyList, [editTitle("Too late")]);

    expect(await readFirstPage(await exported)).toEqual({ title: "Sample page 1", highlighted: true });

    await edit;

    expect(await readFirstPage(await session.exportBytes())).toEqual({ title: "Too late", highlighted: true });
  });
});
