import { ColorDots } from "@editor/ui-kit/ColorDots";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import { useText } from "@/shared/i18n/use-text";
import { useColorPickerText } from "@/shared/ui/use-color-picker-text";
import { DRAW_COLOR_LIST } from "../config/draw-config";
import { drawTexts } from "../config/texts";
import { DrawModeSwitch } from "./DrawModeSwitch";
import { InkSizeControls } from "./InkStyleControls";
import { useDrawSettings, useDrawSettingsStore } from "./use-draw-settings";

/** The options bar of the draw tool: the brush (or the eraser), its colour, thickness and opacity. */
export function DrawOptions() {
  const { change } = useDrawSettingsStore().getState();
  const settings = useDrawSettings();
  const pickerText = useColorPickerText();
  const text = useText(drawTexts);

  return (
    <>
      <DrawModeSwitch mode={settings.mode} color={settings.color} onChange={(mode) => change({ mode })} />
      {settings.mode !== "eraser" && (
        <>
          <ToolbarDivider />
          <ColorDots
            label={text("draw.colorLabel")}
            colorList={DRAW_COLOR_LIST}
            selectedColor={settings.color}
            customLabel={text("draw.customColor")}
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
