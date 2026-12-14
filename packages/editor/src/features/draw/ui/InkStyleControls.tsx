import type { InkPatch, InkStyle } from "@editor/document/model/primitive";
import { OpacityIcon, StrokeWidthIcon } from "@editor/ui-kit/FieldIcons";
import { NumberField } from "@editor/ui-kit/NumberField";
import { sharedTexts } from "@/shared/config/texts";
import { useText } from "@/shared/i18n/use-text";
import { OPACITY_PRESET_LIST, OPACITY_RANGE, WIDTH_PRESET_LIST, WIDTH_RANGE } from "../config/draw-config";
import { drawTexts } from "../config/texts";

interface InkSizeControlsProps {
  style: InkStyle;
  /** A highlighter has a fixed opacity, so it gets no opacity field. */
  hasOpacity: boolean;
  onChange: (patch: InkPatch) => void;
}

/** Thickness and opacity: the same in the tool's options and in the selected drawing's bar. */
export function InkSizeControls({ style, hasOpacity, onChange }: InkSizeControlsProps) {
  const text = useText(drawTexts);
  const sharedText = useText(sharedTexts);
  const presetListLabel = sharedText("numberField.presets");

  return (
    <>
      <NumberField
        label={text("draw.width")}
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
          label={text("draw.opacity")}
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
