import { useStore } from "zustand";
import type { ToolPresetId } from "../config/tool-preset-list";
import { useToolPresetStore } from "./ToolPresetStoreProvider";

export function usePresetColor(presetId: ToolPresetId): string {
  return useStore(useToolPresetStore(), (state) => state.colorById[presetId]);
}
