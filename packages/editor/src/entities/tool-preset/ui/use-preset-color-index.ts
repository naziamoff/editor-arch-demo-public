import { TOOL_PRESET_BY_ID, type ToolPresetId } from "../config/tool-preset-list";
import { usePresetColor } from "./use-preset-color";

/** The current colour's place in the preset's palette, from 0: what analytics events carry instead of the colour. */
export function usePresetColorIndex(presetId: ToolPresetId): number {
  const color = usePresetColor(presetId);

  return TOOL_PRESET_BY_ID[presetId].colorList.indexOf(color);
}
