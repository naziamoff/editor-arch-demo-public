import { expect, it } from "vitest";
import { addTextChange } from "./add-text-change";
import { buildAddTextPayload, createDraft, DEFAULT_FONT_SIZE } from "./draft";

const measureWidth = async (text: string) => text.length * 8;

it("builds no change from an empty draft", async () => {
  expect(await buildAddTextPayload("page-1", createDraft({ x: 10, y: 20 }), 420, measureWidth)).toBeNull();
});

it("builds the change payload from the typed text", async () => {
  const draft = { ...createDraft({ x: 10, y: 20 }), text: "  Hello  " };

  expect(await buildAddTextPayload("page-1", draft, 420, measureWidth)).toEqual({
    pageId: "page-1",
    position: { x: 10, y: 20 },
    lineList: ["Hello"],
    fontSize: DEFAULT_FONT_SIZE,
  });
});

it("wraps the typed text to the width left on the page", async () => {
  const draft = { ...createDraft({ x: 100, y: 20 }), text: "aaaa bbbb cccc" };

  // 100 px left on the page, 8 px per character: "aaaa bbbb" (72) fits, adding " cccc" (112) does not.
  expect((await buildAddTextPayload("page-1", draft, 200, measureWidth))?.lineList).toEqual(["aaaa bbbb", "cccc"]);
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
