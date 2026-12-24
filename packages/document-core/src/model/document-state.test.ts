import { describe, expect, it } from "vitest";
import { fakePdfSource } from "../testing/fake-writer";
import { applyPrimitive, createInitialState, toPageTextList, type NewObjectId } from "./document-state";
import type { ShapeObject } from "./primitive";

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
    const state = applyPrimitive(
      createInitialState(fakePdfSource([["Title"]])),
      { kind: "insert-text-object", pageId: "page-1", position: { x: 1, y: 2 }, text: "Added", fontSize: 14, rotation: 0 },
      counter(),
    );

    expect(state.pageById["page-1"]?.textList.map((text) => "rotation" in text)).toEqual([false, false]);
  });
});
