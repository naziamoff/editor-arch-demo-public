/**
 * Settings that the next object made with a tool starts with. Tools that name the same preset share it:
 * both highlight modes paint with the highlighter colour.
 */
export type ToolPresetId = "highlighter";

export interface ToolPresetDefinition {
  colorList: string[];
  defaultColor: string;
}

export const TOOL_PRESET_BY_ID: Record<ToolPresetId, ToolPresetDefinition> = {
  highlighter: {
    colorList: ["#ffe066", "#a5f3a1", "#ffb3c7", "#a5d8ff", "#ffc98f"],
    defaultColor: "#ffe066",
  },
};
