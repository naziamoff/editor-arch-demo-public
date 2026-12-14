import { TextAaIcon } from "@phosphor-icons/react";
import { NumberField } from "@editor/ui-kit/NumberField";
import { SegmentedControl } from "@editor/ui-kit/SegmentedControl";
import { sharedTexts } from "@/shared/config/texts";
import { useLocale } from "@/shared/i18n/TextProvider";
import { useText } from "@/shared/i18n/use-text";
import { DATE_FORMAT_LIST, FONT_SIZE_PRESET_LIST, MAX_FONT_SIZE, MIN_FONT_SIZE } from "../config/date-format";
import { signDateTexts } from "../config/texts";
import { formatDate } from "../model/format-date";
import { useSignDateSettings, useSignDateSettingsStore } from "./use-sign-date-settings";
import { useToday } from "./use-today";

/** The options bar of the date tool: each format shows today in it, and the size of the text. */
export function SignDateOptions() {
  const settings = useSignDateSettings();
  const { change } = useSignDateSettingsStore().getState();
  const locale = useLocale();
  const today = useToday();
  const text = useText(signDateTexts);
  const sharedText = useText(sharedTexts);

  return (
    <>
      <SegmentedControl
        ariaLabel={text("signDate.formatLabel")}
        optionList={DATE_FORMAT_LIST.map((format) => ({ id: format, label: formatDate(today, format, locale) }))}
        selectedId={settings.format}
        onSelect={(selectedId) => {
          const format = DATE_FORMAT_LIST.find((candidate) => candidate === selectedId);

          if (format !== undefined) change({ format });
        }}
      />
      <NumberField
        label={text("signDate.fontSize")}
        value={settings.fontSize}
        unit="pt"
        min={MIN_FONT_SIZE}
        max={MAX_FONT_SIZE}
        presetList={FONT_SIZE_PRESET_LIST}
        presetListLabel={sharedText("numberField.presets")}
        leadIcon={<TextAaIcon />}
        onChange={(fontSize) => change({ fontSize })}
      />
    </>
  );
}
