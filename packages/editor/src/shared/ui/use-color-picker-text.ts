import type { ColorPickerText } from "@editor/ui-kit/ColorPicker";
import { sharedTexts } from "../config/texts";
import { useText } from "../i18n/use-text";

/** The colour picker's labels; pass `withNone` where the colour can be off (a fill). */
export function useColorPickerText(withNone = false): ColorPickerText {
  const text = useText(sharedTexts);

  return {
    colorLabel: text("color.label"),
    anyColorLabel: text("color.any"),
    hexLabel: text("color.hex"),
    noneLabel: withNone ? text("color.none") : undefined,
  };
}
