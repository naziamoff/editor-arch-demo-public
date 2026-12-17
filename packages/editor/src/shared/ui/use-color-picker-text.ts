import type { ColorPickerText } from "@editor/ui-kit/ColorPicker";
import { useTranslations } from "../i18n/use-translations";

/** The colour picker's labels; pass `withNone` where the colour can be off (a fill). */
export function useColorPickerText(withNone = false): ColorPickerText {
  const t = useTranslations();

  return {
    colorLabel: t("toolPreset.colorLabel"),
    anyColorLabel: t("color.any"),
    hexLabel: t("color.hex"),
    noneLabel: withNone ? t("color.none") : undefined,
  };
}
