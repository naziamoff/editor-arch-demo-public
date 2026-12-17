import { ColorPalette } from "@editor/ui-kit/ColorPalette";
import { useTranslations } from "@/shared/i18n/use-translations";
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
  const t = useTranslations("toolPreset");

  return (
    <ColorPalette
      colorList={TOOL_PRESET_BY_ID[presetId].colorList}
      selectedColor={selectedColor}
      colorLabel={t("colorLabel")}
      customColorLabel={t("customColorLabel")}
      onSelect={(color) => store.getState().setColor(presetId, color)}
    />
  );
}
