import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const addTextTexts = defineTexts({
  uk: {
    "addText.toolLabel": "Додати текст",
    "addText.toolDescription": "Клацніть будь-де на сторінці й пишіть",
    "addText.placeholder": "Введіть текст",
  },
  en: {
    "addText.toolLabel": "Add text",
    "addText.toolDescription": "Click anywhere on the page and type",
    "addText.placeholder": "Type text",
  },
});
