import { expect, it } from "vitest";
import type { PageObject } from "@editor/document/model/primitive";
import { caretAt, CARET_START_TOLERANCE, TEXT_HIGHLIGHT_PADDING, toSelectionRectList, toTextRunList } from "./text-range";

// Monospace stand-in for glyph measurement: every character is width / length wide.
const measure = (text: string, width: number) =>
  Array.from({ length: text.length + 1 }, (_, index) => (width * index) / text.length);

// Two lines; the second is split into two runs and listed out of order on purpose.
const objectList: PageObject[] = [
  { id: "right", type: "text", position: { x: 110, y: 40 }, text: "world", fontSize: 10 },
  { id: "title", type: "text", position: { x: 10, y: 10 }, text: "Brand refresh", fontSize: 10 },
  { id: "left", type: "text", position: { x: 10, y: 40 }, text: "hello", fontSize: 10 },
  { id: "mark", type: "highlight", position: { x: 0, y: 0 }, width: 50, height: 50, color: "#ffe066" },
];
const boundsById = {
  title: { width: 130, height: 10 },
  left: { width: 50, height: 10 },
  right: { width: 50, height: 10 },
  mark: { width: 50, height: 50 },
};
const runList = toTextRunList(objectList, boundsById, measure);

it("orders text as it is read and leaves other objects out", () => {
  expect(runList.map((run) => run.id)).toEqual(["title", "left", "right"]);
});

it("puts the caret in the gap nearest to the pointer", () => {
  expect(caretAt({ x: 10 + 6 * 10 - 3, y: 15 }, runList)).toEqual({ runIndex: 0, charIndex: 6 });
});

it("starts a selection only on or near text", () => {
  expect(caretAt({ x: 300, y: 15 }, runList, CARET_START_TOLERANCE)).toBeNull();
  expect(caretAt({ x: 10, y: 10 + 10 + CARET_START_TOLERANCE }, runList, CARET_START_TOLERANCE)).not.toBeNull();
});

it("highlights only the part of a line between the carets", () => {
  // "Brand refresh": from before "r" of refresh (6) to the end (13).
  expect(toSelectionRectList(runList, { runIndex: 0, charIndex: 6 }, { runIndex: 0, charIndex: 13 })).toEqual([
    { position: { x: 70, y: 10 - TEXT_HIGHLIGHT_PADDING }, width: 70, height: 10 + TEXT_HIGHLIGHT_PADDING * 2 },
  ]);
});

it("covers the tail of the first line, whole runs between, the head of the last — even dragged backwards", () => {
  const rectList = toSelectionRectList(runList, { runIndex: 2, charIndex: 2 }, { runIndex: 0, charIndex: 9 });

  expect(rectList.map((rect) => [rect.position.x, rect.width])).toEqual([[100, 40], [10, 50], [110, 20]]);
});

it("paints nothing for an empty selection", () => {
  expect(toSelectionRectList(runList, { runIndex: 1, charIndex: 3 }, { runIndex: 1, charIndex: 3 })).toEqual([]);
});

it("reads text set sideways along its own line, and turns its highlight with it", () => {
  // Turned 90°: "abcd" runs down the page from (100, 50), its glyphs to the left of that edge.
  const sidewaysList = toTextRunList(
    [{ id: "down", type: "text", position: { x: 100, y: 50 }, text: "abcd", fontSize: 10, rotation: 90 }],
    { down: { width: 40, height: 10 } },
    measure,
  );

  expect(caretAt({ x: 95, y: 70 }, sidewaysList)).toEqual({ runIndex: 0, charIndex: 2 });
  expect(toSelectionRectList(sidewaysList, { runIndex: 0, charIndex: 1 }, { runIndex: 0, charIndex: 3 })).toEqual([
    { position: { x: 85, y: 63 }, width: 20, height: 10 + TEXT_HIGHLIGHT_PADDING * 2, rotation: 90 },
  ]);
});
