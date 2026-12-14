import { defineTexts } from "@/shared/i18n/text-dictionary";

/** Texts this slice owns; the app merges every slice's texts into the editor's dictionary. */
export const shapesTexts = defineTexts({
  uk: {
    "shapes.toolLabel": "Фігури",
    "shapes.toolDescription": "Прямокутники, еліпси, лінії та стрілки",
    "shapes.kindLabel": "Фігура",
    "shapes.rect": "Прямокутник",
    "shapes.ellipse": "Еліпс",
    "shapes.line": "Лінія",
    "shapes.arrow": "Стрілка",
    "shapes.fill": "Заливка",
    "shapes.stroke": "Контур",
    "shapes.strokeWidth": "Товщина контуру, pt",
    "shapes.cornerRadius": "Радіус кутів, pt",
    "shapes.cursorTip.rect": "Клацніть або протягніть, щоб додати прямокутник",
    "shapes.cursorTip.ellipse": "Клацніть або протягніть, щоб додати еліпс",
    "shapes.cursorTip.line": "Клацніть або протягніть, щоб додати лінію",
    "shapes.cursorTip.arrow": "Клацніть або протягніть, щоб додати стрілку",
  },
  en: {
    "shapes.toolLabel": "Shapes",
    "shapes.toolDescription": "Rectangles, ellipses, lines and arrows",
    "shapes.kindLabel": "Shape",
    "shapes.rect": "Rectangle",
    "shapes.ellipse": "Ellipse",
    "shapes.line": "Line",
    "shapes.arrow": "Arrow",
    "shapes.fill": "Fill",
    "shapes.stroke": "Stroke",
    "shapes.strokeWidth": "Stroke width, pt",
    "shapes.cornerRadius": "Corner radius, pt",
    "shapes.cursorTip.rect": "Click or drag to add a rectangle",
    "shapes.cursorTip.ellipse": "Click or drag to add an ellipse",
    "shapes.cursorTip.line": "Click or drag to add a line",
    "shapes.cursorTip.arrow": "Click or drag to add an arrow",
  },
});
