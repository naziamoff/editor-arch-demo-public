import { expect, it } from "vitest";
import { TOOL_PRESET_BY_ID } from "../config/tool-preset-list";
import { createToolPresetStore } from "./tool-preset-store";

it("starts every preset with its default colour", () => {
  expect(createToolPresetStore().getState().colorById.highlighter).toBe(TOOL_PRESET_BY_ID.highlighter.defaultColor);
});

it("accepts a custom colour outside the palette", () => {
  const store = createToolPresetStore();

  store.getState().setColor("highlighter", "#123ABC");

  expect(store.getState().colorById.highlighter).toBe("#123abc");
});

it("ignores a value that is not a colour", () => {
  const store = createToolPresetStore();

  store.getState().setColor("highlighter", "red; background: url(x)");

  expect(store.getState().colorById.highlighter).toBe(TOOL_PRESET_BY_ID.highlighter.defaultColor);
});
