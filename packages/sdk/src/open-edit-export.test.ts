import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { afterEach, describe, expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { createDocumentSession, type DocumentSession } from "@editor/document/model/document-session";
import type { DocumentPrimitive } from "@editor/document/model/primitive";
import type { PdfjsReader } from "@editor/engine-pdfjs/create-pdfjs-reader";
import { createPdfjsReaderInNode } from "@editor/engine-pdfjs/testing/create-pdfjs-reader-in-node";
import { openPdflibWriter } from "@editor/engine-pdflib/create-pdflib-writer";
import { decryptWithPassword, mayBeLocked } from "@editor/engine-pdflib/pdf-encryption/decrypt-pdf";

// The editor's own path from a file to a session (see `editor.tsx`): unlock, read with pdf.js, write with pdf-lib,
// and hand every new file back to the reader. Nothing here is a fake: what the reader finds is what the session starts
// from, and what the writer saves is read back by the same reader.
const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../apps/host/public/sample.pdf", import.meta.url));

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };

const openReaderList: PdfjsReader[] = [];

afterEach(() => {
  for (const reader of openReaderList.splice(0)) reader.close();
});

async function openReader(bytes: Uint8Array): Promise<PdfjsReader> {
  const reader = await createPdfjsReaderInNode(bytes);

  openReaderList.push(reader);

  return reader;
}

async function openLikeTheEditor(bytes: Uint8Array, password?: string): Promise<{ session: DocumentSession; reader: PdfjsReader }> {
  const unlocked = mayBeLocked(bytes) ? await decryptWithPassword(bytes, password ?? "") : bytes;
  const reader = await openReader(unlocked);
  const source = await reader.readPdfSource();
  const writer = await openPdflibWriter({ bytes: source.rawBytes, source });
  const session = createDocumentSession({
    writer,
    source,
    ...(password === undefined ? {} : { openedWithPassword: password }),
    onBytesChange: (nextBytes) => reader.refresh(nextBytes),
  });

  return { session, reader };
}

function loadSample(): Uint8Array {
  return new Uint8Array(readFileSync(SAMPLE_PDF_PATH));
}

async function readTextList(bytes: Uint8Array, pageIndex = 0): Promise<string[]> {
  const source = await (await openReader(bytes)).readPdfSource();

  return source.pageList[pageIndex]?.textRunList.map(({ str }) => str) ?? [];
}

function textOf(session: DocumentSession, pageId: string): string[] {
  const objectList = session.getSnapshot().pageById[pageId]?.objectList ?? [];

  return objectList.flatMap((pageObject) => (pageObject.type === "text" ? [pageObject.text] : []));
}

function formField(fieldKind: "text" | "radio", ordinal: number, options: { name?: string; required?: boolean; radioGroup?: number; y?: number } = {}): DocumentPrimitive {
  const isRadio = fieldKind === "radio";

  return {
    kind: "insert-mark-object",
    pageId: "page-1",
    mark: {
      type: "form-field",
      fieldKind,
      position: { x: 40, y: options.y ?? 200 },
      width: isRadio ? 14 : 150,
      height: isRadio ? 14 : 21,
      ordinal,
      name: options.name ?? "",
      required: options.required ?? false,
      fontSize: null,
      hint: "",
      multiline: false,
      radioGroup: options.radioGroup ?? null,
      optionList: [],
      dateFormat: null,
      value: "",
      checked: false,
      signature: null,
    },
  };
}

describe("a file opened the way the editor opens it", () => {
  it("starts the session from the text the reader finds in the file", async () => {
    const { session } = await openLikeTheEditor(loadSample());

    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-2", "page-3"]);
    expect(textOf(session, "page-1")).toEqual([
      "Sample page 1",
      "This is a real PDF, rendered by pdfjs.",
      "Add text, highlight and undo over this background.",
    ]);
  });

  it("hands every change to the reader, which then reads the file as the session shows it, and so does the export", async () => {
    const { session, reader } = await openLikeTheEditor(loadSample());
    const objectId = session.getSnapshot().pageById["page-1"]?.objectList[0]?.id ?? "";

    await session.submitChange(applyList, [
      { kind: "edit-text-object", pageId: "page-1", objectId, text: "Changed" },
      { kind: "insert-text-object", pageId: "page-2", position: { x: 40, y: 300 }, text: "Added", fontSize: 14 },
    ]);

    const refreshed = (await reader.readPdfSource()).pageList;

    expect(refreshed[0]?.textRunList.map(({ str }) => str)).toEqual(["Changed", "This is a real PDF, rendered by pdfjs.", "Add text, highlight and undo over this background."]);
    expect(refreshed[1]?.textRunList.map(({ str }) => str)).toContain("Added");
    expect(await readTextList(await session.exportBytes(), 1)).toContain("Added");

    await session.undo();

    expect((await reader.readPdfSource()).pageList[0]?.textRunList.map(({ str }) => str)).toContain("Sample page 1");
  });

  // Known gap: the writer measures with pdf-lib's widthOfTextAtSize, which takes Helvetica's kerning ("ex" is 30 units
  // narrower), while the text is drawn without it, so the box is narrower than the text in the file. Flip to `it`
  // once the measure and the drawing agree.
  it.fails("measures text to be added as wide as the reader finds it once it is in the file", async () => {
    const { session } = await openLikeTheEditor(loadSample());
    const measured = session.measureInsertTextWidth("page-2", "Measured text", 14);

    await session.submitChange(applyList, [{ kind: "insert-text-object", pageId: "page-2", position: { x: 40, y: 300 }, text: "Measured text", fontSize: 14 }]);
    const [, page2] = (await (await openReader(await session.exportBytes())).readPdfSource()).pageList;
    const run = page2?.textRunList.find(({ str }) => str === "Measured text");

    expect(measured).toBeGreaterThan(0);
    expect(run?.width).toBeCloseTo(measured, 1);
  });
});

describe("a password", () => {
  it("locks the export: the reader asks for it, and the file opens with it", async () => {
    const { session } = await openLikeTheEditor(loadSample());

    await session.submitChange(applyList, [{ kind: "set-password", password: "open sesame" }]);
    const locked = await session.exportBytes();

    await expect(createPdfjsReaderInNode(locked)).rejects.toMatchObject({ fault: { code: "password-required" } });
    expect(await readTextList(await decryptWithPassword(locked, "open sesame"))).toContain("Sample page 1");
  });

  it("locks the file again on export when it was opened with one", async () => {
    const { session: first } = await openLikeTheEditor(loadSample());

    await first.submitChange(applyList, [{ kind: "set-password", password: "open sesame" }]);
    const { session } = await openLikeTheEditor(await first.exportBytes(), "open sesame");
    const exported = await session.exportBytes();

    await expect(createPdfjsReaderInNode(exported)).rejects.toMatchObject({ fault: { code: "password-required" } });
    expect(await readTextList(await decryptWithPassword(exported, "open sesame"))).toContain("Sample page 1");
  });

  it("leaves the export open once it is taken off", async () => {
    const { session } = await openLikeTheEditor(loadSample());

    await session.submitChange(applyList, [{ kind: "set-password", password: "open sesame" }]);
    await session.submitChange(applyList, [{ kind: "set-password", password: null }]);

    expect(await readTextList(await session.exportBytes())).toContain("Sample page 1");
  });
});

describe("a radio group in the exported file", () => {
  it("is one field with an option per button, Required when any button is, beside a text field of the same name", async () => {
    const { session } = await openLikeTheEditor(loadSample());

    await session.submitChange(applyList, [
      formField("text", 1, { name: "Group 1", y: 160 }),
      formField("radio", 1, { radioGroup: 1, name: "Yes", y: 200 }),
      formField("radio", 2, { radioGroup: 1, name: "Yes", required: true, y: 230 }),
    ]);
    const form = (await PDFDocument.load(await session.exportBytes())).getForm();
    const group = form.getRadioGroup("Group 1 2");

    expect(form.getFields().map((field) => field.getName()).sort()).toEqual(["Group 1", "Group 1 2"]);
    expect(group.getOptions()).toEqual(["Yes", "Yes 2"]);
    expect(group.isRequired()).toBe(true);
    expect(form.getTextField("Group 1").isRequired()).toBe(false);
  });

  it("is not Required because a text field of the same name is", async () => {
    const { session } = await openLikeTheEditor(loadSample());

    await session.submitChange(applyList, [formField("text", 1, { name: "Group 1", required: true, y: 160 }), formField("radio", 1, { radioGroup: 1, y: 200 })]);
    const form = (await PDFDocument.load(await session.exportBytes())).getForm();
    const [radioName] = form.getFields().flatMap((field) => (field.constructor.name === "PDFRadioGroup" ? [field.getName()] : []));

    expect(form.getTextField("Group 1").isRequired()).toBe(true);
    expect(form.getRadioGroup(radioName ?? "").isRequired()).toBe(false);
  });
});
