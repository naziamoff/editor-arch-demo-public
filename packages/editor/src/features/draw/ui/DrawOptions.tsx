import { ColorDots } from "@editor/ui-kit/ColorDots";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import { useTranslations } from "@/shared/i18n/use-translations";
import { useColorPickerText } from "@/shared/ui/use-color-picker-text";
import { DRAW_COLOR_LIST } from "../config/draw-config";
import { DrawModeSwitch } from "./DrawModeSwitch";
import { InkSizeControls } from "./InkStyleControls";
import { useDrawSettings, useDrawSettingsStore } from "./use-draw-settings";

/** The options bar of the draw tool: the brush (or the eraser), its colour, thickness and opacity. */
export function DrawOptions() {
  const { change } = useDrawSettingsStore().getState();
  const settings = useDrawSettings();
  const pickerText = useColorPickerText();
  const t = useTranslations("draw");

  return (
    <>
      <DrawModeSwitch mode={settings.mode} color={settings.color} onChange={(mode) => change({ mode })} />
      {settings.mode !== "eraser" && (
        <>
          <ToolbarDivider />
          <ColorDots
            label={t("colorLabel")}
            colorList={DRAW_COLOR_LIST}
            selectedColor={settings.color}
            customLabel={t("customColor")}
            pickerText={pickerText}
            onChange={(color) => change({ color })}
          />
          <ToolbarDivider />
          <InkSizeControls style={settings} hasOpacity={settings.mode !== "highlighter"} onChange={change} />
        </>
      )}
    </>
  );
}
