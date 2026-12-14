import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const zoomTexts = defineTexts({
  uk: {
    "zoom.in": "Збільшити",
    "zoom.out": "Зменшити",
    "zoom.reset": "Скинути масштаб",
  },
  en: {
    "zoom.in": "Zoom in",
    "zoom.out": "Zoom out",
    "zoom.reset": "Reset zoom",
  },
});
