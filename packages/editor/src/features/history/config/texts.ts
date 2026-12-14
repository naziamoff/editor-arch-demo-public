import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const historyTexts = defineTexts({
  uk: {
    "history.undo": "Скасувати",
    "history.redo": "Повернути",
  },
  en: {
    "history.undo": "Undo",
    "history.redo": "Redo",
  },
});
