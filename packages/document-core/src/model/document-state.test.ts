import { describe, expect, it } from "vitest";
import { fakePdfSource } from "../testing/fake-writer";
import { DocumentError, type DocumentFaultCode } from "./document-error";
import { applyPrimitive, createInitialState, toPageTextList, type DocumentState, type NewObjectId } from "./document-state";
import type { DocumentPrimitive, ShapeObject } from "./primitive";

const blueBoxShape: Omit<ShapeObject, "id"> = {
  type: "shape",
  position: { x: 40, y: 60 },
  shapeKind: "rect",
  start: { x: 0, y: 0 },
  end: { x: 120, y: 50 },
  strokeColor: "#2f7bff",
  fillColor: null,
  strokeWidth: 2,
  cornerRadius: 4,
};

/** The code the core refuses the primitive with, or null when it takes it. */
function refusalOf(state: DocumentState, primitive: DocumentPrimitive): DocumentFaultCode | null {
  try {
    applyPrimitive(state, primitive, counter());

    return null;
  } catch (error) {
    if (error instanceof DocumentError) return error.fault.code as DocumentFaultCode;

    throw error;
  }
}

function counter(): NewObjectId {
  let number = 1;

  return (type) => `${type}-${number++}`;
}

describe("document state", () => {
  it("starts with each page's file runs as text objects that point back at them", () => {
    const state = createInitialState(fakePdfSource([["Title", "Body"], []]));

    expect(state.pageIdList).toEqual(["page-1", "page-2"]);
    expect(state.pageById["page-1"]?.textList).toMatchObject([
      { id: "pdf-text-1-0", text: "Title", sourceIndex: 0 },
      { id: "pdf-text-1-1", text: "Body", sourceIndex: 1 },
    ]);
  });

  it("leaves the given state as it was and shares every page and list the primitive did not touch", () => {
    const state = createInitialState(fakePdfSource([["Title"], ["Other"]]));
    const next = applyPrimitive(
      state,
      { kind: "insert-mark-object", pageId: "page-1", mark: blueBoxShape },
      counter(),
    );

    expect(state.pageById["page-1"]?.markList).toEqual([]);
    expect(next.pageById["page-2"]).toBe(state.pageById["page-2"]);
    expect(next.pageById["page-1"]?.textList).toBe(state.pageById["page-1"]?.textList);
  });

  it("restyles, moves and removes a mark", () => {
    const newObjectId = counter();
    let state = createInitialState(fakePdfSource([[]]));

    state = applyPrimitive(state, { kind: "insert-mark-object", pageId: "page-1", mark: blueBoxShape }, newObjectId);
    state = applyPrimitive(
      state,
      { kind: "patch-mark-object", pageId: "page-1", objectId: "shape-1", markType: "shape", patch: { shapeKind: "ellipse" } },
      newObjectId,
    );
    state = applyPrimitive(state, { kind: "move-object", pageId: "page-1", objectId: "shape-1", position: { x: 5, y: 6 } }, newObjectId);

    expect(state.pageById["page-1"]?.markList).toEqual([{ ...blueBoxShape, id: "shape-1", shapeKind: "ellipse", position: { x: 5, y: 6 } }]);

    state = applyPrimitive(state, { kind: "remove-object", pageId: "page-1", objectId: "shape-1" }, newObjectId);

    expect(state.pageById["page-1"]?.markList).toEqual([]);
  });

  it("resizes a mark into a new box and refuses to resize text", () => {
    const newObjectId = counter();
    let state = createInitialState(fakePdfSource([["Title"]]));

    state = applyPrimitive(state, { kind: "insert-mark-object", pageId: "page-1", mark: blueBoxShape }, newObjectId);
    state = applyPrimitive(
      state,
      { kind: "resize-mark-object", pageId: "page-1", objectId: "shape-1", frame: { position: { x: 1, y: 2 }, width: 60, height: 100 } },
      newObjectId,
    );

    expect(state.pageById["page-1"]?.markList).toEqual([
      { ...blueBoxShape, id: "shape-1", position: { x: 1, y: 2 }, start: { x: 0, y: 0 }, end: { x: 60, y: 100 } },
    ]);
    expect(() =>
      applyPrimitive(
        state,
        { kind: "resize-mark-object", pageId: "page-1", objectId: "pdf-text-1-0", frame: { position: { x: 0, y: 0 }, width: 10, height: 10 } },
        newObjectId,
      ),
    ).toThrow();
  });

  it("turns a mark and refuses to turn text", () => {
    const newObjectId = counter();
    let state = createInitialState(fakePdfSource([["Title"]]));

    state = applyPrimitive(state, { kind: "insert-mark-object", pageId: "page-1", mark: blueBoxShape }, newObjectId);
    state = applyPrimitive(state, { kind: "rotate-mark-object", pageId: "page-1", objectId: "shape-1", rotation: 45 }, newObjectId);

    expect(state.pageById["page-1"]?.markList[0]?.rotation).toBe(45);
    expect(() =>
      applyPrimitive(state, { kind: "rotate-mark-object", pageId: "page-1", objectId: "pdf-text-1-0", rotation: 45 }, newObjectId),
    ).toThrow();
  });

  it("refuses a patch meant for another type", () => {
    const newObjectId = counter();
    const state = applyPrimitive(
      createInitialState(fakePdfSource([[]])),
      { kind: "insert-mark-object", pageId: "page-1", mark: blueBoxShape },
      newObjectId,
    );

    expect(() =>
      applyPrimitive(
        state,
        { kind: "patch-mark-object", pageId: "page-1", objectId: "shape-1", markType: "ink", patch: { width: 3 } },
        newObjectId,
      ),
    ).toThrow(/is a shape, not a ink/);
  });

  it("describes the page's text to the writer: file runs by index, added text without one", () => {
    const state = applyPrimitive(
      createInitialState(fakePdfSource([["Title"]])),
      { kind: "insert-text-object", pageId: "page-1", position: { x: 1, y: 2 }, text: "Added", fontSize: 14 },
      counter(),
    );
    const page = state.pageById["page-1"];

    expect(page === undefined ? [] : toPageTextList(page)).toEqual([
      { sourceIndex: 0, text: "Title", fontSize: 12, position: { x: 40, y: 40 } },
      { sourceIndex: null, text: "Added", fontSize: 14, position: { x: 1, y: 2 } },
    ]);
  });

  it("keeps the turn of text set sideways, the file's and added alike, and tells the writer", () => {
    const source = fakePdfSource([["Sideways"]]);
    const run = source.pageList[0]?.textRunList[0];

    if (run !== undefined) run.rotation = 270;

    const state = applyPrimitive(
      createInitialState(source),
      { kind: "insert-text-object", pageId: "page-1", position: { x: 1, y: 2 }, text: "Upright", fontSize: 14, rotation: -90 },
      counter(),
    );
    const page = state.pageById["page-1"];

    expect(page?.textList.map((text) => text.rotation)).toEqual([270, 270]);
    expect(page === undefined ? [] : toPageTextList(page).map((text) => text.rotation)).toEqual([270, 270]);
  });

  it("leaves the turn out of upright text", () => {
    const source = fakePdfSource([["Title"]]);
    const run = source.pageList[0]?.textRunList[0];

    if (run !== undefined) run.rotation = 0;

    const state = applyPrimitive(
      createInitialState(source),
      { kind: "insert-text-object", pageId: "page-1", position: { x: 1, y: 2 }, text: "Added", fontSize: 14, rotation: 0 },
      counter(),
    );

    expect(state.pageById["page-1"]?.textList.map((text) => "rotation" in text)).toEqual([false, false]);
  });

  it("moves and removes the one object named, text or mark, and leaves the others where they were", () => {
    const newObjectId = counter();
    let state = createInitialState(fakePdfSource([["Title", "Body"]]));

    state = applyPrimitive(state, { kind: "insert-mark-object", pageId: "page-1", mark: blueBoxShape }, newObjectId);
    state = applyPrimitive(state, { kind: "insert-mark-object", pageId: "page-1", mark: { ...blueBoxShape, strokeColor: "#ff0000" } }, newObjectId);
    state = applyPrimitive(state, { kind: "move-object", pageId: "page-1", objectId: "pdf-text-1-0", position: { x: 7, y: 8 } }, newObjectId);
    state = applyPrimitive(state, { kind: "remove-object", pageId: "page-1", objectId: "shape-1" }, newObjectId);

    expect(state.pageById["page-1"]?.textList.map(({ text, position }) => ({ text, position }))).toEqual([
      { text: "Title", position: { x: 7, y: 8 } },
      { text: "Body", position: { x: 40, y: 60 } },
    ]);
    expect(state.pageById["page-1"]?.markList).toEqual([{ ...blueBoxShape, id: "shape-2", strokeColor: "#ff0000" }]);

    state = applyPrimitive(state, { kind: "remove-object", pageId: "page-1", objectId: "pdf-text-1-1" }, newObjectId);

    expect(state.pageById["page-1"]?.textList.map((text) => text.text)).toEqual(["Title"]);
  });

  it("keeps an added text's turn within one turn, and none at a whole turn", () => {
    const insert = (rotation: number) =>
      applyPrimitive(
        createInitialState(fakePdfSource([[]])),
        { kind: "insert-text-object", pageId: "page-1", position: { x: 1, y: 2 }, text: "Added", fontSize: 14, rotation },
        counter(),
      ).pageById["page-1"]?.textList[0];

    expect(insert(450)).toMatchObject({ id: "text-1", rotation: 90 });
    expect(insert(360)).not.toHaveProperty("rotation");
  });

  it("opens without a password when the file's is empty", () => {
    expect(createInitialState(fakePdfSource([[]])).password).toBeNull();
    expect(createInitialState(fakePdfSource([[]]), "").password).toBeNull();
    expect(createInitialState(fakePdfSource([[]]), "secret").password).toBe("secret");
  });

  it("refuses with a code that says why", () => {
    let state = createInitialState(fakePdfSource([["Title"], []]));

    state = applyPrimitive(state, { kind: "insert-mark-object", pageId: "page-1", mark: blueBoxShape }, counter());

    expect(refusalOf(state, { kind: "rotate-page", pageId: "page-9", turn: 90 })).toBe("unknown-page");
    expect(refusalOf(state, { kind: "move-object", pageId: "page-1", objectId: "text-9", position: { x: 0, y: 0 } })).toBe("unknown-object");
    expect(refusalOf(state, { kind: "remove-object", pageId: "page-1", objectId: "text-9" })).toBe("unknown-object");
    expect(refusalOf(state, { kind: "edit-text-object", pageId: "page-1", objectId: "shape-1", text: "x" })).toBe("unknown-object");
    expect(refusalOf(state, { kind: "patch-mark-object", pageId: "page-1", objectId: "pdf-text-1-0", markType: "shape", patch: {} })).toBe(
      "unknown-object",
    );
    expect(refusalOf(state, { kind: "patch-mark-object", pageId: "page-1", objectId: "shape-1", markType: "ink", patch: {} })).toBe(
      "object-type-mismatch",
    );
    expect(refusalOf(state, { kind: "set-password", password: "" })).toBe("empty-password");
    expect(refusalOf(state, { kind: "order-pages", pageIdList: ["page-1", "page-1"] })).toBe("page-order-mismatch");
    expect(refusalOf(state, { kind: "order-pages", pageIdList: ["page-2"] })).toBe("page-order-mismatch");
    expect(refusalOf(state, { kind: "order-pages", pageIdList: ["page-1", "page-2", "page-2"] })).toBe("page-order-mismatch");
    expect(refusalOf(state, { kind: "order-pages", pageIdList: ["page-2", "page-1", "page-3"] })).toBe("page-order-mismatch");
    expect(refusalOf(state, { kind: "order-pages", pageIdList: ["page-2", "page-1"] })).toBeNull();

    const onePage = applyPrimitive(state, { kind: "remove-page", pageId: "page-2" }, counter());

    // The removed page's state stays for undo, but it is no longer the document's.
    expect(refusalOf(onePage, { kind: "rotate-page", pageId: "page-2", turn: 90 })).toBe("unknown-page");
    expect(refusalOf(onePage, { kind: "remove-page", pageId: "page-2" })).toBe("unknown-page");
    expect(refusalOf(onePage, { kind: "remove-page", pageId: "page-1" })).toBe("last-page");
  });

  it("tells the host how many pages a mismatched order had, and which mark types a patch mixed up", () => {
    const state = applyPrimitive(
      createInitialState(fakePdfSource([[], [], []])),
      { kind: "insert-mark-object", pageId: "page-1", mark: blueBoxShape },
      counter(),
    );
    const faultOf = (primitive: DocumentPrimitive) => {
      try {
        applyPrimitive(state, primitive, counter());
      } catch (error) {
        return error instanceof DocumentError ? error.fault : error;
      }

      return null;
    };

    expect(faultOf({ kind: "order-pages", pageIdList: ["page-1"] })).toEqual({
      layer: "document",
      code: "page-order-mismatch",
      facts: { pageCount: 3, orderedPageCount: 1 },
    });
    expect(faultOf({ kind: "patch-mark-object", pageId: "page-1", objectId: "shape-1", markType: "ink", patch: {} })).toEqual({
      layer: "document",
      code: "object-type-mismatch",
      facts: { markType: "shape", expectedMarkType: "ink" },
    });
  });
});
