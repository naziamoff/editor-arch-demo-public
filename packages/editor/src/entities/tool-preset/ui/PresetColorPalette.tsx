import { ColorPalette } from "@editor/ui-kit/ColorPalette";
import { sharedTexts } from "@/shared/config/texts";
import { useText } from "@/shared/i18n/use-text";
import { toolPresetTexts } from "../config/texts";
import { TOOL_PRESET_BY_ID, type ToolPresetId } from "../config/tool-preset-list";
import { useToolPresetStore } from "./ToolPresetStoreProvider";
import { usePresetColor } from "./use-preset-color";

interface PresetColorPaletteProps {
  presetId: ToolPresetId;
}

/** The ui-kit palette bound to one preset: what any tool shows to pick the colour of its next object. */
export function PresetColorPalette({ presetId }: PresetColorPaletteProps) {
  const store = useToolPresetStore();
  const selectedColor = usePresetColor(presetId);
  const text = useText(toolPresetTexts);
  const sharedText = useText(sharedTexts);

  return (
    <ColorPalette
      colorList={TOOL_PRESET_BY_ID[presetId].colorList}
      selectedColor={selectedColor}
      colorLabel={sharedText("color.label")}
      customColorLabel={text("toolPreset.customColorLabel")}
      onSelect={(color) => store.getState().setColor(presetId, color)}
    />
  );
}
