import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const drawTexts = defineTexts({
  uk: {
    "draw.toolLabel": "Малювати",
    "draw.toolDescription": "Ручка, маркер і текстовидільник від руки",
    "draw.brushLabel": "Пензель",
    "draw.pen": "Ручка",
    "draw.marker": "Маркер",
    "draw.highlighter": "Текстовидільник · текст лишається читабельним",
    "draw.eraser": "Гумка · стирає штрих повністю",
    "draw.colorLabel": "Колір пензля",
    "draw.customColor": "Свій колір",
    "draw.color": "Колір",
    "draw.width": "Товщина, pt",
    "draw.opacity": "Непрозорість",
  },
  en: {
    "draw.toolLabel": "Draw",
    "draw.toolDescription": "Freehand pen, marker and highlighter",
    "draw.brushLabel": "Brush",
    "draw.pen": "Pen",
    "draw.marker": "Marker",
    "draw.highlighter": "Highlighter · text stays readable",
    "draw.eraser": "Eraser · removes whole strokes",
    "draw.colorLabel": "Brush colour",
    "draw.customColor": "Custom colour",
    "draw.color": "Colour",
    "draw.width": "Thickness, pt",
    "draw.opacity": "Opacity",
  },
});
