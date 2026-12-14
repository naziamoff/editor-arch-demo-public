import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const editTextTexts = defineTexts({
  uk: {
    "editText.placeholder": "Новий текст",
  },
  en: {
    "editText.placeholder": "New text",
  },
});
