import { defineCatalog } from "@/shared/analytics/define-catalog";

/** The document's life in the editor: the sdk sends these. */
export const documentEvents = defineCatalog({
  document: {
    opened: {
      when: "файл розібрано й редактор показано",
      payload: { pageCount: "number" },
    },
    firstShown: {
      when: "перша сторінка вперше намальована на canvas",
      payload: { msSinceMount: "number" },
    },
    exported: {
      when: "хост отримав файл з exportDocument",
      payload: { pageCount: "number" },
    },
  },
});

/**
 * Editing a text: edit-text sends these for the file's own text, add-text for text added in this session. Two
 * features send them, so they live one level below both, here; `origin` says which text it was.
 */
export const textEditEvents = defineCatalog({
  text: {
    editStarted: {
      when: "користувач відкрив текст на редагування; origin: доданий у цій сесії чи вже був у файлі",
      payload: { pageIndex: "number", origin: ["added", "file"] },
    },
    edited: {
      when: "ядро прийняло правку тексту; origin: доданого в цій сесії чи того, що вже був у файлі",
      payload: { pageIndex: "number", length: "number", origin: ["added", "file"] },
    },
  },
});

