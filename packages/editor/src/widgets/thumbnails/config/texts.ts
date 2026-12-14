import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const thumbnailsTexts = defineTexts({
  uk: {
    "pages.label": "Сторінки",
    "pages.show": "Показати сторінки",
    "pages.hide": "Сховати сторінки",
    "thumbnails.objectCount": "об'єктів",
  },
  en: {
    "pages.label": "Pages",
    "pages.show": "Show pages",
    "pages.hide": "Hide pages",
    "thumbnails.objectCount": "objects",
  },
});
