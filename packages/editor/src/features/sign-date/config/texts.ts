import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const signDateTexts = defineTexts({
  uk: {
    "signDate.toolLabel": "Дата",
    "signDate.toolDescription": "Додати дату поруч із підписом",
    "signDate.cursorTip": "Клацніть, щоб додати дату",
    "signDate.formatLabel": "Формат дати",
    "signDate.fontSize": "Розмір шрифту, pt",
  },
  en: {
    "signDate.toolLabel": "Date",
    "signDate.toolDescription": "Add the date next to a signature",
    "signDate.cursorTip": "Click to add the date",
    "signDate.formatLabel": "Date format",
    "signDate.fontSize": "Font size, pt",
  },
});
