import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const signSignatureTexts = defineTexts({
  uk: {
    "signSignature.dialogTitle": "Ваш підпис",
    "signSignature.typePlaceholder": "Ваше ім'я",
    "signSignature.toolLabel": "Підпис",
    "signSignature.toolDescription": "Намалюйте, надрукуйте чи завантажте підпис і поставте його",
    "signSignature.cursorTip": "Клацніть, щоб поставити підпис",
    "signSignature.saved": "Збережений підпис",
    "signSignature.change": "Змінити",
    "signSignature.create": "Створити підпис",
  },
  en: {
    "signSignature.dialogTitle": "Your signature",
    "signSignature.typePlaceholder": "Your name",
    "signSignature.toolLabel": "Signature",
    "signSignature.toolDescription": "Draw, type or upload a signature and place it",
    "signSignature.cursorTip": "Click to place your signature",
    "signSignature.saved": "Saved signature",
    "signSignature.change": "Change",
    "signSignature.create": "Create a signature",
  },
});
