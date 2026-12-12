import { createStore } from "zustand/vanilla";
import { TOOL_PRESET_BY_ID, type ToolPresetId } from "../config/tool-preset-list";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export interface ToolPresetState {
  colorById: Record<ToolPresetId, string>;
  setColor(presetId: ToolPresetId, color: string): void;
}

function toDefaultColorById(): Record<ToolPresetId, string> {
  const entryList = Object.entries(TOOL_PRESET_BY_ID).map(([id, preset]) => [id, preset.defaultColor]);

  return Object.fromEntries(entryList) as Record<ToolPresetId, string>;
}

export function createToolPresetStore() {
  return createStore<ToolPresetState>()((set) => ({
    colorById: toDefaultColorById(),
    setColor: (presetId, color) => {
      // Any colour is allowed (the palette has a custom picker), but only a well-formed one.
      if (HEX_COLOR.test(color)) {
        set((state) => ({ colorById: { ...state.colorById, [presetId]: color.toLowerCase() } }));
      }
    },
  }));
}

export type ToolPresetStore = ReturnType<typeof createToolPresetStore>;
