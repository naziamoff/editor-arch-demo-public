import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const functionalTexts = defineTexts({
  uk: {
    "functional.edit.label": "Правка",
    "functional.edit.description": "Текст, фігури, малювання й підсвітка",
    "functional.sign.label": "Підпис",
    "functional.sign.description": "Підпис, ініціали й дата",
    "functional.sign.hintTitle": "Інструменти підпису тут",
    "functional.sign.hint": "Поставте підпис, ініціали чи дату. Вони лишаться на сторінці, коли ви вийдете з блоку «Підпис».",
  },
  en: {
    "functional.edit.label": "Edit",
    "functional.edit.description": "Text, shapes, drawing and highlights",
    "functional.sign.label": "Sign",
    "functional.sign.description": "Signature, initials and the date",
    "functional.sign.hintTitle": "Sign tools are here",
    "functional.sign.hint": "Place your signature, initials or the date. They stay on the page when you leave Sign.",
  },
});
