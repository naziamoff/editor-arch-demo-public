import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const functionalRailTexts = defineTexts({
  uk: {
    "functional.railLabel": "Блоки інструментів",
    "functional.switchLabel": "Блок інструментів",
  },
  en: {
    "functional.railLabel": "Tool blocks",
    "functional.switchLabel": "Tool block",
  },
});
