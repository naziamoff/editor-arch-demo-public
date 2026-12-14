import { defineTexts } from "../i18n/text-dictionary";

/** Texts of the generic controls in shared (colour picker, number field): nothing in them names a feature. */
export const sharedTexts = defineTexts({
  uk: {
    "color.none": "Без заливки",
    "color.any": "Будь-який колір",
    "color.hex": "Колір у HEX",
    "numberField.presets": "Готові значення",
    "color.label": "Колір",
    "common.renderCount": "рендерів",
  },
  en: {
    "color.none": "No fill",
    "color.any": "Any colour",
    "color.hex": "Hex colour",
    "numberField.presets": "Presets",
    "color.label": "Colour",
    "common.renderCount": "renders",
  },
});
