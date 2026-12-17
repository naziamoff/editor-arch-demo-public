import type { InkPatch, InkStyle } from "@editor/document/model/primitive";
import { OpacityIcon, StrokeWidthIcon } from "@editor/ui-kit/FieldIcons";
import { NumberField } from "@editor/ui-kit/NumberField";
import { useTranslations } from "@/shared/i18n/use-translations";
import { OPACITY_PRESET_LIST, OPACITY_RANGE, WIDTH_PRESET_LIST, WIDTH_RANGE } from "../config/draw-config";

interface InkSizeControlsProps {
  style: InkStyle;
  /** A highlighter has a fixed opacity, so it gets no opacity field. */
  hasOpacity: boolean;
  onChange: (patch: InkPatch) => void;
}

/** Thickness and opacity: the same in the tool's options and in the selected drawing's bar. */
export function InkSizeControls({ style, hasOpacity, onChange }: InkSizeControlsProps) {
  const t = useTranslations("draw");
  const tNumberField = useTranslations("numberField");
  const presetListLabel = tNumberField("presets");

  return (
    <>
      <NumberField
        label={t("width")}
        value={style.width}
        unit="pt"
        {...WIDTH_RANGE}
        presetList={WIDTH_PRESET_LIST}
        presetListLabel={presetListLabel}
        leadIcon={<StrokeWidthIcon />}
        onChange={(width) => onChange({ width })}
      />
      {hasOpacity && (
        <NumberField
          label={t("opacity")}
          value={style.opacity}
          unit="%"
          {...OPACITY_RANGE}
          presetList={OPACITY_PRESET_LIST}
          presetListLabel={presetListLabel}
          leadIcon={<OpacityIcon />}
          onChange={(opacity) => onChange({ opacity })}
        />
      )}
    </>
  );
}
