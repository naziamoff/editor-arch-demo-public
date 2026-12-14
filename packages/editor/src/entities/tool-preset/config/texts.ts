import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const toolPresetTexts = defineTexts({
  uk: {
    "toolPreset.customColorLabel": "Свій колір",
  },
  en: {
    "toolPreset.customColorLabel": "Custom colour",
  },
});
