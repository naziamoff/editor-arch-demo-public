import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const toolbarTexts = defineTexts({
  uk: {
    "toolbar.tools": "Інструменти",
    "toolbar.changes": "Зміни",
    "toolbar.view": "Вигляд",
    "toolbar.select": "Вибрати",
    "toolbar.selectDescription": "Вибрати й змінити текст, підсвітки та фігури",
    "functional.hintClose": "Зрозуміло",
  },
  en: {
    "toolbar.tools": "Tools",
    "toolbar.changes": "Changes",
    "toolbar.view": "View",
    "toolbar.select": "Select",
    "toolbar.selectDescription": "Select and edit text, highlights and shapes",
    "functional.hintClose": "Got it",
  },
});
