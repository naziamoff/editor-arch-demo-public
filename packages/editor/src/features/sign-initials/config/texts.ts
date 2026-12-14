import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const signInitialsTexts = defineTexts({
  uk: {
    "signInitials.toolLabel": "Ініціали",
    "signInitials.toolDescription": "Поставте ініціали на цій сторінці або на всіх",
    "signInitials.cursorTip": "Клацніть, щоб поставити ініціали",
    "signInitials.cursorTipAllPages": "Клацніть, щоб поставити ініціали на всіх сторінках",
    "signInitials.saved": "Збережені ініціали",
    "signInitials.change": "Змінити",
    "signInitials.create": "Створити ініціали",
    "signInitials.allPages": "На всіх сторінках",
    "signInitials.dialogTitle": "Ваші ініціали",
    "signInitials.typePlaceholder": "АБ",
  },
  en: {
    "signInitials.toolLabel": "Initials",
    "signInitials.toolDescription": "Place your initials, on this page or on every page",
    "signInitials.cursorTip": "Click to place your initials",
    "signInitials.cursorTipAllPages": "Click to place your initials on every page",
    "signInitials.saved": "Saved initials",
    "signInitials.change": "Change",
    "signInitials.create": "Create initials",
    "signInitials.allPages": "On every page",
    "signInitials.dialogTitle": "Your initials",
    "signInitials.typePlaceholder": "AB",
  },
});
