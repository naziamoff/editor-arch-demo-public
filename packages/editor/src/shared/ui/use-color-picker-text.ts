import type { ColorPickerText } from "@editor/ui-kit/ColorPicker";
import { useText } from "../i18n/use-text";

/** The colour picker's labels; pass `withNone` where the colour can be off (a fill). */
export function useColorPickerText(withNone = false): ColorPickerText {
  const text = useText();

  return {
    colorLabel: text("toolPreset.colorLabel"),
    anyColorLabel: text("color.any"),
    hexLabel: text("color.hex"),
    noneLabel: withNone ? text("color.none") : undefined,
  };
}
