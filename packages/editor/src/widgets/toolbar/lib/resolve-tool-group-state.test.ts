import { expect, it } from "vitest";
import type { ToolModeEntry } from "@/shared/config/navigation";
import { resolveToolGroupState } from "./resolve-tool-group-state";

const modeList: ToolModeEntry[] = [
  { feature: { id: "highlight-text", tool: {} }, labelKey: "highlight.textMode" },
  { feature: { id: "highlight-area", tool: {} }, labelKey: "highlight.areaMode" },
];

it("opens the first mode the first time", () => {
  expect(resolveToolGroupState(modeList, null, undefined)).toEqual({ currentMode: modeList[0], isActive: false });
});

it("reopens the last used mode", () => {
  expect(resolveToolGroupState(modeList, "add-text", "highlight-area")?.currentMode.feature.id).toBe("highlight-area");
});

it("falls back to the first mode when the remembered one was switched off by the host", () => {
  expect(resolveToolGroupState(modeList.slice(0, 1), null, "highlight-area")?.currentMode.feature.id).toBe("highlight-text");
});

it("is active only while one of its modes is the active tool", () => {
  expect(resolveToolGroupState(modeList, "highlight-area", "highlight-text")).toEqual({
    currentMode: modeList[1],
    isActive: true,
  });
});
