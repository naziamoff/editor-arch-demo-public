import { expect, it } from "vitest";
import { addTextChange } from "./add-text-change";
import { buildAddTextPayload, createDraft, DEFAULT_FONT_SIZE } from "./draft";

const measureWidth = (text: string) => text.length * 8;
const PAGE = { width: 420, height: 600 };

it("builds no change from an empty draft", () => {
  expect(buildAddTextPayload("page-1", createDraft({ x: 10, y: 20 }), PAGE, measureWidth)).toBeNull();
});

it("builds the change payload from the typed text", () => {
  const draft = { ...createDraft({ x: 10, y: 20 }), text: "  Hello  " };

  expect(buildAddTextPayload("page-1", draft, PAGE, measureWidth)).toEqual({
    pageId: "page-1",
    position: { x: 10, y: 20 },
    lineList: ["Hello"],
    fontSize: DEFAULT_FONT_SIZE,
    rotation: 0,
  });
});

it("wraps the typed text to the width left on the page", () => {
  const draft = { ...createDraft({ x: 100, y: 20 }), text: "aaaa bbbb cccc" };

  // 100 px left on the page, 8 px per character: "aaaa bbbb" (72) fits, adding " cccc" (112) does not.
  expect(buildAddTextPayload("page-1", draft, { width: 200, height: 600 }, measureWidth)?.lineList).toEqual(["aaaa bbbb", "cccc"]);
});

it("describes a fitting change as one insert primitive", () => {
  const primitiveList = addTextChange.toPrimitiveList({
    pageId: "page-1",
    position: { x: 10, y: 20 },
    lineList: ["Hello"],
    fontSize: 16,
  });

  expect(primitiveList).toEqual([
    { kind: "insert-text-object", pageId: "page-1", position: { x: 10, y: 20 }, text: "Hello", fontSize: 16 },
  ]);
});

it("inserts one text object per wrapped line, stacked by line height", () => {
  const primitiveList = addTextChange.toPrimitiveList({
    pageId: "page-1",
    position: { x: 10, y: 20 },
    lineList: ["first line", "second line"],
    fontSize: 10,
  });

  expect(primitiveList).toEqual([
    { kind: "insert-text-object", pageId: "page-1", position: { x: 10, y: 20 }, text: "first line", fontSize: 10 },
    { kind: "insert-text-object", pageId: "page-1", position: { x: 10, y: 33 }, text: "second line", fontSize: 10 },
  ]);
});

it("wraps text turned to read up the page to the room above it", () => {
  // On a page turned 90° the text is turned 270° to stand upright: it runs towards the page's top.
  const draft = { ...createDraft({ x: 100, y: 100 }, 270), text: "aaaa bbbb cccc" };

  expect(buildAddTextPayload("page-1", draft, PAGE, measureWidth)?.lineList).toEqual(["aaaa bbbb", "cccc"]);
});

it("stacks the lines of turned text below one another as it reads, and keeps the turn on each", () => {
  const primitiveList = addTextChange.toPrimitiveList({
    pageId: "page-1",
    position: { x: 10, y: 200 },
    lineList: ["first line", "second line"],
    fontSize: 10,
    rotation: 270,
  });

  expect(primitiveList).toEqual([
    { kind: "insert-text-object", pageId: "page-1", position: { x: 10, y: 200 }, text: "first line", fontSize: 10, rotation: 270 },
    { kind: "insert-text-object", pageId: "page-1", position: { x: 23, y: 200 }, text: "second line", fontSize: 10, rotation: 270 },
  ]);
});
