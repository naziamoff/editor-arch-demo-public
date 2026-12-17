import { expect, it } from "vitest";
import { mergeMessages } from "./merge-messages";

const source = {
  history: { undo: "Undo", redo: "Redo" },
  shapes: { rect: "Rectangle", cursorTip: { rect: "Click to add a rectangle" } },
};

it("takes each translated text and keeps the source one for the rest", () => {
  expect(mergeMessages(source, { history: { undo: "Скасувати" }, shapes: { cursorTip: { rect: "Клацніть" } } })).toEqual({
    history: { undo: "Скасувати", redo: "Redo" },
    shapes: { rect: "Rectangle", cursorTip: { rect: "Клацніть" } },
  });
});

it("keeps the shape of the source: drops keys it no longer has and texts that stand where it has a namespace", () => {
  expect(mergeMessages(source, { history: { undo: "Скасувати", removed: "Видалено" }, shapes: { cursorTip: "Клацніть" } })).toEqual({
    history: { undo: "Скасувати", redo: "Redo" },
    shapes: { rect: "Rectangle", cursorTip: { rect: "Click to add a rectangle" } },
  });
});

it("falls back to the source for whatever is not a tree of texts", () => {
  expect(mergeMessages(source, null)).toEqual(source);
  expect(mergeMessages(source, { history: ["Скасувати"] })).toEqual(source);
});
