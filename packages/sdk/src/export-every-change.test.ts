import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import type { DocumentSession } from "@editor/document/model/document-session";
import type { DocumentPrimitive, MarkPatch, MarkType, ObjectFrame, PageObjectOfType, Point } from "@editor/document/model/primitive";
import type { PdfSourcePage } from "@editor/engine-contract/pdf-source";
import { createPdfjsReaderInNode } from "@editor/engine-pdfjs/testing/create-pdfjs-reader-in-node";
import { decryptWithPassword } from "@editor/engine-pdflib/pdf-encryption/decrypt-pdf";
import { boundsOf, type Box, readPaintList } from "./testing/read-paint-list";
import { openLikeTheEditor, openReader } from "./testing/open-like-the-editor";

// Every change the core can make, opened, changed and exported the way the editor does it, and then read back from
// the exported file: the change is there, where it was asked for, and the rest of the file is as it was.
// `caseListByKind` is keyed by the primitive's kind, and `markCases` by the mark's type, so a new kind or a new mark
// type does not compile until it has its cases here.

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };
const SAMPLE_PDF_PATH = fileURLToPath(new URL("../../../apps/host/public/sample.pdf", import.meta.url));
const PAGE_HEIGHT = 800;

// ── Text and pages: the bundled sample, three pages of three lines each, read back with pdf.js ──

type RunList = PdfSourcePage["textRunList"];

async function openSample() {
  const opened = await openLikeTheEditor(new Uint8Array(readFileSync(SAMPLE_PDF_PATH)));

  return { ...opened, original: await readRunsByPage(opened.session) };
}

async function readRunsByPage(session: DocumentSession): Promise<RunList[]> {
  const source = await (await openReader(await session.exportBytes())).readPdfSource();

  return source.pageList.map((page) => page.textRunList);
}

function firstLines(runsByPage: readonly RunList[]): string[] {
  return runsByPage.map((runList) => runList[0]?.str ?? "");
}

const FIRST_LINE_ID = "pdf-text-1-0";

// ── Marks: a blank page with the mark under test beside one that no change touches ──

const BYSTANDER = { type: "highlight", position: { x: 400, y: 600 }, width: 50, height: 20, color: "#00ffff" } as const;
const BYSTANDER_PAINT = { bounds: { x: 400, y: 600, width: 50, height: 20 }, fill: "#00ffff", stroke: null, opacity: 0.45 };

interface MarkCase<T extends MarkType> {
  mark: Omit<PageObjectOfType<T>, "id">;
  /** Where it shows, unturned, in view space. */
  box: Box;
  /** Where the exported file shows it, or nothing when the file does not have it. */
  find(file: PDFDocument): Box | undefined;
  patch: MarkPatch<PageObjectOfType<T>>;
  /** The patched fields as the exported file has them. */
  checkPatched(file: PDFDocument): void;
}

function paintedIn(color: string) {
  return (file: PDFDocument): Box | undefined => {
    const paintList = readPaintList(file.getPage(0)).filter((paint) => paint.fill === color || paint.stroke === color);

    return paintList.length === 0 ? undefined : boundsOf(paintList);
  };
}

function fieldBox(file: PDFDocument): Box | undefined {
  const field = file.getForm().getFields().find((candidate) => candidate.getName() === "Company");
  const rectangle = field?.acroField.getWidgets()[0]?.getRectangle();

  return rectangle === undefined ? undefined : { ...rectangle, y: PAGE_HEIGHT - rectangle.y - rectangle.height };
}

const signatureDrawing = {
  width: 50,
  height: 20,
  color: "#2f55d4",
  strokeList: [{ pointList: [{ x: 0, y: 0 }, { x: 50, y: 20 }], width: 2 }],
  outlineList: [],
};

const markCases: { [T in MarkType]: MarkCase<T> } = {
  highlight: {
    mark: { type: "highlight", position: { x: 60, y: 140 }, width: 120, height: 80, color: "#ffff00" },
    box: { x: 60, y: 140, width: 120, height: 80 },
    find: paintedIn("#ffff00"),
    patch: { color: "#ff8800" },
    checkPatched(file) {
      expect(paintedIn("#ffff00")(file)).toBeUndefined();
      expect(readPaintList(file.getPage(0))).toContainEqual(
        expect.objectContaining({ bounds: { x: 60, y: 140, width: 120, height: 80 }, fill: "#ff8800", opacity: 0.45 }),
      );
    },
  },
  shape: {
    mark: {
      type: "shape", shapeKind: "rect", position: { x: 60, y: 140 }, start: { x: 0, y: 0 }, end: { x: 120, y: 80 },
      strokeColor: "#336699", fillColor: null, strokeWidth: 3, cornerRadius: 0,
    },
    box: { x: 60, y: 140, width: 120, height: 80 },
    find: paintedIn("#336699"),
    patch: { strokeColor: "#aa3300", strokeWidth: 5, fillColor: "#ffcc00" },
    checkPatched(file) {
      expect(paintedIn("#336699")(file)).toBeUndefined();
      expect(readPaintList(file.getPage(0))).toContainEqual(
        expect.objectContaining({ bounds: { x: 60, y: 140, width: 120, height: 80 }, stroke: "#aa3300", strokeWidth: 5, fill: "#ffcc00" }),
      );
    },
  },
  ink: {
    mark: { type: "ink", brush: "pen", position: { x: 60, y: 140 }, pointList: [{ x: 0, y: 0 }, { x: 45, y: 65 }, { x: 120, y: 80 }], color: "#16a34a", width: 3, opacity: 100 },
    box: { x: 60, y: 140, width: 120, height: 80 },
    find: paintedIn("#16a34a"),
    patch: { color: "#9333ea", width: 6, opacity: 50 },
    checkPatched(file) {
      expect(paintedIn("#16a34a")(file)).toBeUndefined();
      expect(readPaintList(file.getPage(0))).toContainEqual(
        expect.objectContaining({ bounds: { x: 60, y: 140, width: 120, height: 80 }, stroke: "#9333ea", strokeWidth: 6, opacity: 0.5 }),
      );
    },
  },
  // The box keeps the drawing's proportions, so the drawing fills it and its one line runs corner to corner.
  signature: {
    mark: { type: "signature", role: "signature", position: { x: 60, y: 140 }, width: 100, height: 40, drawing: signatureDrawing },
    box: { x: 60, y: 140, width: 100, height: 40 },
    find: paintedIn("#2f55d4"),
    patch: { drawing: { ...signatureDrawing, color: "#111111" } },
    checkPatched(file) {
      expect(paintedIn("#2f55d4")(file)).toBeUndefined();
      expect(paintedIn("#111111")(file)).toEqual({ x: 60, y: 140, width: 100, height: 40 });
    },
  },
  "form-field": {
    mark: {
      type: "form-field", fieldKind: "text", position: { x: 60, y: 140 }, width: 120, height: 40, ordinal: 1, name: "Company",
      required: true, fontSize: null, hint: "", multiline: false, radioGroup: null, optionList: [], dateFormat: null,
      value: "", checked: false, signature: null,
    },
    box: { x: 60, y: 140, width: 120, height: 40 },
    find: fieldBox,
    patch: { value: "Office", required: false, hint: "Where you work" },
    checkPatched(file) {
      const field = file.getForm().getTextField("Company");

      expect(field.getText()).toBe("Office");
      expect(field.isRequired()).toBe(false);
      expect(fieldBox(file)).toEqual({ x: 60, y: 140, width: 120, height: 40 });
    },
  },
};

async function openWithMark(type: MarkType) {
  const file = await PDFDocument.create();
  file.addPage([600, PAGE_HEIGHT]);
  const { session } = await openLikeTheEditor(await file.save());

  await session.submitChange(applyList, [
    { kind: "insert-mark-object", pageId: "page-1", mark: markCases[type].mark },
    { kind: "insert-mark-object", pageId: "page-1", mark: BYSTANDER },
  ]);

  const objectId = session.getSnapshot().pageById["page-1"]?.objectList.find((pageObject) => pageObject.type === type)?.id ?? "";

  return { session, objectId };
}

async function exported(session: DocumentSession): Promise<PDFDocument> {
  const file = await PDFDocument.load(await session.exportBytes());

  // No change to one mark moves, repaints or drops another.
  expect(readPaintList(file.getPage(0))).toContainEqual(expect.objectContaining(BYSTANDER_PAINT));

  return file;
}

function closeBox({ x, y, width, height }: Box) {
  return { x: expect.closeTo(x), y: expect.closeTo(y), width: expect.closeTo(width), height: expect.closeTo(height) };
}

/** One case per mark type, so a change to marks is checked on each of them. */
function forEachMarkType(title: string, run: (type: MarkType, markCase: MarkCase<MarkType>) => Promise<void>): CaseList {
  return Object.fromEntries(
    Object.entries(markCases).map(([type, markCase]) => [`${type}: ${title}`, () => run(type as MarkType, markCase as MarkCase<MarkType>)]),
  );
}

type CaseList = Record<string, () => Promise<void>>;

const newPosition: Point = { x: 250, y: 400 };
const newFrame: ObjectFrame = { position: { x: 100, y: 300 }, width: 180, height: 120 };

const caseListByKind = {
  "insert-text-object": {
    "puts the text where it was placed, at its size, and leaves the rest of the file as it was": async () => {
      const { session, original } = await openSample();

      await session.submitChange(applyList, [{ kind: "insert-text-object", pageId: "page-2", position: { x: 40, y: 300 }, text: "Added", fontSize: 14 }]);
      const [page1, page2, page3] = await readRunsByPage(session);

      expect(page2).toEqual([...(original[1] ?? []), expect.objectContaining({ str: "Added", position: { x: 40, y: 300 }, fontSize: 14 })]);
      expect([page1, page3]).toEqual([original[0], original[2]]);
    },
  },
  "edit-text-object": {
    "writes the new text in the place and size of the old, and leaves the rest of the file as it was": async () => {
      const { session, original } = await openSample();

      await session.submitChange(applyList, [{ kind: "edit-text-object", pageId: "page-1", objectId: FIRST_LINE_ID, text: "Changed" }]);
      const [page1, ...otherPages] = await readRunsByPage(session);

      expect(page1).toEqual([expect.objectContaining({ str: "Changed", position: { x: 40, y: 34 }, fontSize: 20 }), ...(original[0] ?? []).slice(1)]);
      expect(otherPages).toEqual(original.slice(1));
    },
  },
  "insert-mark-object": forEachMarkType("puts the mark in the box it was placed in", async (type, markCase) => {
    const { session } = await openWithMark(type);

    expect(markCase.find(await exported(session))).toEqual(closeBox(markCase.box));
  }),
  "patch-mark-object": forEachMarkType("exports the mark with the fields the patch changed, in the same box", async (type, markCase) => {
    const { session, objectId } = await openWithMark(type);

    await session.submitChange(applyList, [
      { kind: "patch-mark-object", pageId: "page-1", objectId, markType: type, patch: markCase.patch } as DocumentPrimitive,
    ]);

    markCase.checkPatched(await exported(session));
  }),
  "remove-object": {
    "takes the line out of the page and leaves the other lines and pages as they were": async () => {
      const { session, original } = await openSample();

      await session.submitChange(applyList, [{ kind: "remove-object", pageId: "page-1", objectId: FIRST_LINE_ID }]);
      const [page1, ...otherPages] = await readRunsByPage(session);

      expect(page1).toEqual((original[0] ?? []).slice(1));
      expect(otherPages).toEqual(original.slice(1));
    },
    ...forEachMarkType("takes the mark out of the file", async (type, markCase) => {
      const { session, objectId } = await openWithMark(type);

      await session.submitChange(applyList, [{ kind: "remove-object", pageId: "page-1", objectId }]);

      expect(markCase.find(await exported(session))).toBeUndefined();
    }),
  },
  "move-object": {
    "moves the line to the new place at its size and leaves the other lines and pages as they were": async () => {
      const { session, original } = await openSample();

      await session.submitChange(applyList, [{ kind: "move-object", pageId: "page-1", objectId: FIRST_LINE_ID, position: newPosition }]);
      const [page1, ...otherPages] = await readRunsByPage(session);
      const [firstLine, ...restOfPage] = original[0] ?? [];

      expect(page1).toHaveLength(original[0]?.length ?? 0);
      expect(page1).toEqual(expect.arrayContaining([...restOfPage, { ...firstLine, position: newPosition }]));
      expect(otherPages).toEqual(original.slice(1));
    },
    ...forEachMarkType("moves the whole mark to the new place, its size kept", async (type, markCase) => {
      const { session, objectId } = await openWithMark(type);

      await session.submitChange(applyList, [{ kind: "move-object", pageId: "page-1", objectId, position: newPosition }]);

      expect(markCase.find(await exported(session))).toEqual(closeBox({ ...markCase.box, ...newPosition }));
    }),
  },
  "resize-mark-object": forEachMarkType("fits what the mark shows into the new box", async (type, markCase) => {
    const { session, objectId } = await openWithMark(type);
    // A signature keeps its drawing's proportions, so its new box keeps them too.
    const frame = type === "signature" ? { ...newFrame, width: 150, height: 60 } : newFrame;

    await session.submitChange(applyList, [{ kind: "resize-mark-object", pageId: "page-1", objectId, frame }]);

    expect(markCase.find(await exported(session))).toEqual(closeBox({ ...frame.position, width: frame.width, height: frame.height }));
  }),
  "rotate-mark-object": forEachMarkType("turns the mark a quarter about its centre", async (type, markCase) => {
    const { session, objectId } = await openWithMark(type);
    const { x, y, width, height } = markCase.box;

    await session.submitChange(applyList, [{ kind: "rotate-mark-object", pageId: "page-1", objectId, rotation: 90 }]);

    // A quarter turn about the centre swaps the box's sides and keeps its centre.
    expect(markCase.find(await exported(session))).toEqual(
      closeBox({ x: x + width / 2 - height / 2, y: y + height / 2 - width / 2, width: height, height: width }),
    );
  }),
  "rotate-page": {
    "turns that page in the file and keeps what is on every page": async () => {
      const { session, original } = await openSample();

      await session.submitChange(applyList, [{ kind: "rotate-page", pageId: "page-2", turn: 90 }]);
      const file = await PDFDocument.load(await session.exportBytes());
      const source = await (await openReader(await session.exportBytes())).readPdfSource();

      expect(file.getPages().map((page) => page.getRotation().angle)).toEqual([0, 90, 0]);
      expect(source.pageList.map((page) => page.textRunList.map(({ str }) => str))).toEqual(original.map((runList) => runList.map(({ str }) => str)));
    },
  },
  "order-pages": {
    "puts the pages in the new order, each with its own content": async () => {
      const { session, original } = await openSample();

      await session.submitChange(applyList, [{ kind: "order-pages", pageIdList: ["page-3", "page-1", "page-2"] }]);

      expect(await readRunsByPage(session)).toEqual([original[2], original[0], original[1]]);
    },
  },
  "remove-page": {
    "takes the page out and keeps the others in order": async () => {
      const { session, original } = await openSample();

      await session.submitChange(applyList, [{ kind: "remove-page", pageId: "page-2" }]);
      const runsByPage = await readRunsByPage(session);

      expect(firstLines(runsByPage)).toEqual(["Sample page 1", "Sample page 3"]);
      expect(runsByPage).toEqual([original[0], original[2]]);
    },
  },
  "set-password": {
    "locks the file, which then opens with that password to the same content": async () => {
      const { session, original } = await openSample();

      await session.submitChange(applyList, [{ kind: "set-password", password: "open sesame" }]);
      const locked = await session.exportBytes();
      const unlocked = await (await openReader(await decryptWithPassword(locked, "open sesame"))).readPdfSource();

      await expect(createPdfjsReaderInNode(locked)).rejects.toMatchObject({ fault: { code: "password-required" } });
      expect(unlocked.pageList.map((page) => page.textRunList)).toEqual(original);
    },
  },
} satisfies Record<DocumentPrimitive["kind"], CaseList>;

for (const [kind, caseList] of Object.entries(caseListByKind)) {
  describe(kind, () => {
    for (const [title, run] of Object.entries(caseList)) {
      it(title, async () => {
        expect.hasAssertions();
        await run();
      });
    }
  });
}
