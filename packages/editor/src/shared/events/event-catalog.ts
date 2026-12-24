import { defineCatalog, toEventNames, type EventMapOf } from "./define-catalog";

/**
 * Every event the editor can send, grouped by subject. This is the contract with the host: names here are what the
 * host subscribes to, so they describe what the user did, not which feature or widget did it.
 * To add an event: a line here, then `notifyHostAboutEvent(EDITOR_EVENTS.<subject>.<event>, payload)` where it happens.
 */
/** The kinds of form field, as the formField events name them. */
const FORM_FIELD_KIND_LIST = ["text", "checkbox", "radio", "dropdown", "date", "signature"] as const;

export const eventCatalog = defineCatalog({
  document: {
    opened: {
      when: "файл розібрано й редактор показано",
      payload: { pageCount: "number" },
    },
    firstShown: {
      when: "перша сторінка вперше намальована на canvas",
      payload: { msSinceMount: "number" },
    },
    unlocked: {
      when: "файл із паролем відкрито паролем, введеним на екрані входу; failedAttemptCount — скільки неправильних паролів введено перед тим",
      payload: { failedAttemptCount: "number" },
    },
    exported: {
      when: "хост отримав файл з exportDocument",
      payload: { pageCount: "number" },
    },
  },
  text: {
    added: {
      when: "користувач завершив новий текст, і ядро прийняло зміну",
      payload: { pageIndex: "number", length: "number", lineCount: "number" },
    },
    draftCancelled: {
      when: "користувач закрив чернетку нового тексту клавішею Escape",
      payload: { pageIndex: "number", hadText: "boolean" },
    },
    editStarted: {
      when: "користувач відкрив текст на редагування; origin: доданий у цій сесії чи вже був у файлі",
      payload: { pageIndex: "number", origin: ["added", "file"] },
    },
    edited: {
      when: "ядро прийняло правку тексту; origin: доданого в цій сесії чи того, що вже був у файлі",
      payload: { pageIndex: "number", length: "number", origin: ["added", "file"] },
    },
  },
  highlight: {
    textAdded: {
      when: "ядро прийняло підсвітку виділеного тексту",
      payload: { pageIndex: "number", colorIndex: "number", lineCount: "number" },
    },
    areaAdded: {
      when: "ядро прийняло підсвітку прямокутної області",
      payload: { pageIndex: "number", colorIndex: "number" },
    },
  },
  shape: {
    added: {
      when: "ядро прийняло нову фігуру (протягуванням чи кліком)",
      payload: { pageIndex: "number", shapeKind: ["rect", "ellipse", "line", "arrow"], isClick: "boolean" },
    },
    restyled: {
      when: "ядро прийняло зміну вигляду вибраної фігури з її панелі",
      payload: { property: ["shapeKind", "fillColor", "strokeColor", "strokeWidth", "cornerRadius"] },
    },
  },
  drawing: {
    added: {
      when: "ядро прийняло новий штрих",
      payload: { pageIndex: "number", brush: ["pen", "marker", "highlighter"] },
    },
    erased: {
      when: "ядро прийняло стирання штриха гумкою",
      payload: { pageIndex: "number" },
    },
    restyled: {
      when: "ядро прийняло зміну вигляду вибраного штриха з його панелі",
      payload: { property: ["color", "width", "opacity"] },
    },
  },
  object: {
    deleted: {
      when: "ядро прийняло видалення об'єкта (кнопкою чи клавішею)",
      payload: { pageIndex: "number" },
    },
    resized: {
      when: "ядро прийняло зміну розміру позначки, яку користувач потягнув за ручку рамки",
      payload: { pageIndex: "number" },
    },
    rotated: {
      when: "ядро прийняло поворот позначки ручкою над рамкою; rotation — новий кут у градусах за годинниковою стрілкою, 0–359",
      payload: { pageIndex: "number", rotation: "number" },
    },
  },
  functional: {
    switched: {
      when: "користувач перейшов до іншого блоку інструментів (панеллю навігації чи перемикачем на mobile)",
      payload: { from: ["edit", "sign", "fields", "organize", "protect"], to: ["edit", "sign", "fields", "organize", "protect"] },
    },
  },
  pages: {
    rotated: {
      when: "ядро прийняло поворот сторінок на 90° за годинниковою в Organize; pageCount — скільки сторінок повернуто",
      payload: { pageCount: "number" },
    },
    deleted: {
      when: "ядро прийняло видалення сторінок в Organize; pageCount — скільки сторінок видалено",
      payload: { pageCount: "number" },
    },
    moved: {
      when: "ядро прийняло новий порядок сторінок після перетягування чи ⌥ зі стрілкою в Organize; pageCount — скільки сторінок перенесено",
      payload: { pageCount: "number" },
    },
  },
  signDate: {
    committed: {
      when: "ядро прийняло дату, поставлену кліком інструмента «Дата»",
      payload: { pageIndex: "number", format: ["dd.MM.yyyy", "d MMMM yyyy", "yyyy-MM-dd"] },
    },
  },
  signSignature: {
    committed: {
      when: "ядро прийняло підпис, поставлений кліком інструмента «Підпис»; source — як підпис створено в діалозі",
      payload: { pageIndex: "number", source: ["draw", "type", "upload"] },
    },
  },
  signInitials: {
    committed: {
      when: "ядро прийняло ініціали, поставлені кліком інструмента «Ініціали»; allPages — чи стали вони на всі сторінки однією зміною",
      payload: { pageIndex: "number", allPages: "boolean" },
    },
  },
  detectFields: {
    searched: {
      when: "користувач відкрив «Знайти поля»: foundCount — скільки місць для заповнення знайдено, pageCount — на скількох сторінках",
      payload: { foundCount: "number", pageCount: "number" },
    },
    added: {
      when: "ядро прийняло поля, зроблені зі знайдених місць; fieldCount — скільки додано з foundCount знайдених, pageCount — на скількох сторінках",
      payload: { foundCount: "number", fieldCount: "number", pageCount: "number" },
    },
  },
  fillIn: {
    fieldFilled: {
      when: "ядро прийняло те, що заповнили в полі (текст, дату, варіант, позначку, кнопку групи чи підпис); isEmpty — поле очистили",
      payload: { fieldKind: FORM_FIELD_KIND_LIST, isEmpty: "boolean" },
    },
    formCleared: {
      when: "ядро прийняло «Очистити все» під час заповнення; fieldCount — скільки заповнених полів очищено",
      payload: { fieldCount: "number" },
    },
    finished: {
      when: "користувач натиснув «Готово» під час заповнення; requiredLeftCount — скільки обов'язкових полів (груп) ще порожні, тоді заповнення триває",
      payload: { stopCount: "number", filledCount: "number", requiredLeftCount: "number" },
    },
  },
  formField: {
    added: {
      when: "ядро прийняло нове поле форми з панелі «Додати поля»; via — як його поставили: перетягнули картку, клацнули картку й сторінку, чи Enter на картці (поле стає посеред поточної сторінки)",
      payload: { pageIndex: "number", fieldKind: FORM_FIELD_KIND_LIST, via: ["drag", "click", "keyboard"] },
    },
    changed: {
      when: "ядро прийняло зміну поля з його панелі чи налаштувань: обов'язкове чи ні, розмір шрифту, назва, підказка, кілька рядків, група перемикача, варіанти випадного списку, формат дати",
      payload: { property: ["required", "fontSize", "name", "hint", "multiline", "radioGroup", "optionList", "dateFormat"] },
    },
    optionAdded: {
      when: "ядро прийняло нову кнопку групи перемикачів, додану плюсом біля групи",
      payload: { pageIndex: "number" },
    },
    groupMoved: {
      when: "ядро прийняло переміщення групи перемикачів за її назву над рамкою; buttonCount — скільки кнопок групи на сторінці зрушило",
      payload: { pageIndex: "number", buttonCount: "number" },
    },
    duplicated: {
      when: "ядро прийняло копію поля, поставлену під ним (чи над ним, коли знизу немає місця); via — кнопкою панелі чи ⌘D / Ctrl+D",
      payload: { pageIndex: "number", fieldKind: FORM_FIELD_KIND_LIST, via: ["button", "shortcut"] },
    },
    cut: {
      when: "ядро прийняло вирізання поля (⌘X / Ctrl+X чи «Вирізати» в меню браузера): поле в буфері, на сторінці його вже немає",
      payload: { pageIndex: "number", fieldKind: FORM_FIELD_KIND_LIST },
    },
    pasted: {
      when: "ядро прийняло поле, вставлене з буфера: на його місце, коли воно на екрані, інакше посеред видимої частини поточної сторінки",
      payload: { pageIndex: "number", fieldKind: FORM_FIELD_KIND_LIST },
    },
  },
  password: {
    set: {
      when: "ядро прийняло пароль на відкриття файлу з інструмента «Пароль»; isChange — файл уже мав пароль, і його замінено новим",
      payload: { isChange: "boolean" },
    },
    removed: {
      when: "ядро прийняло зняття пароля: файл знову відкривається без нього",
      payload: {},
    },
  },
  history: {
    stepped: {
      when: "ядро скасувало або повернуло останню зміну",
      payload: { direction: ["undo", "redo"] },
    },
  },
});

/** Full event name → payload, for every event in the catalog. */
export type EventMap = EventMapOf<typeof eventCatalog>;

export type EventName = keyof EventMap;

/**
 * Every event name, in the catalog's shape: `EDITOR_EVENTS.text.added === "text.added"`. The editor sends events with
 * them and the host subscribes with them (the sdk re-exports this object), so find all references on an event
 * in the catalog shows both. `event-catalog-usage.test.ts` keeps the editor from writing a name as a string.
 */
export const EDITOR_EVENTS = toEventNames(eventCatalog);

/** Sends one event of the catalog: `notifyHostAboutEvent(EDITOR_EVENTS.text.added, { … })`. The compiler checks the name and payload. */
export type NotifyHostAboutEvent = <TName extends EventName>(name: TName, payload: EventMap[TName]) => void;
