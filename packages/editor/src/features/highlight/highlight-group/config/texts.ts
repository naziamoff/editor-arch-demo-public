import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const highlightGroupTexts = defineTexts({
  uk: {
    "highlight.toolLabel": "Підсвітити",
    "highlight.toolDescription": "Позначити текст або область сторінки",
    "highlight.textMode": "Текст",
    "highlight.areaMode": "Область",
    "highlight.modeLabel": "Режим підсвітки",
  },
  en: {
    "highlight.toolLabel": "Highlight",
    "highlight.toolDescription": "Mark text or an area of the page",
    "highlight.textMode": "Text",
    "highlight.areaMode": "Area",
    "highlight.modeLabel": "Highlight mode",
  },
});
