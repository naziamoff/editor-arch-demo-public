const EDITOR = "^packages/editor/src";

// Slice groups: a folder that only groups related slices (features/highlight/{highlight-area,highlight-text}).
// Each slice inside is a slice of its own; the group folder holds no code.
const SLICE_GROUP_LIST = ["highlight"];
const SLICE = `(?:(?:${SLICE_GROUP_LIST.join("|")})/[^/]+|[^/]+)`;

function forbidLayerImport(fromLayer, toLayerList) {
  return {
    name: `fsd-${fromLayer}-imports-only-lower-layers`,
    severity: "error",
    from: { path: `${EDITOR}/${fromLayer}/` },
    to: { path: `${EDITOR}/(${toLayerList.join("|")})/` },
  };
}

function forbidCrossSliceImport(layer) {
  return {
    name: `fsd-no-cross-slice-imports-in-${layer}`,
    severity: "error",
    from: { path: `${EDITOR}/${layer}/(${SLICE})/` },
    to: { path: `${EDITOR}/${layer}/`, pathNot: `${EDITOR}/${layer}/$1/` },
  };
}

module.exports = {
  forbidden: [
    {
      name: "host-sees-only-sdk",
      comment: "Хост імпортує лише дві точки входу пакета sdk.",
      severity: "error",
      from: { path: "^apps/host/" },
      to: { path: "^packages/", pathNot: "^packages/sdk/src/(editor|headless)\\.tsx?$" },
    },
    {
      name: "engine-is-created-only-in-sdk",
      comment:
        "Рушії (пакет на бібліотеку: pdfjs, pdflib…) імпортує лише пакет sdk; рушій сам себе — теж. Решта бачить порти з engine-contract. Що рушії не бачать одне одного, тримає engine-sees-only-itself-and-engine-contract.",
      severity: "error",
      from: { path: "^(apps|packages)/", pathNot: "^packages/(sdk|engine)/" },
      to: { path: "^packages/engine/" },
    },
    {
      name: "engine-sees-only-itself-and-engine-contract",
      comment:
        "Рушій — адаптер порту ядра. З коду монорепо він бачить лише власний пакет і engine-contract: порт writer-а (текст і команди малювання), PdfSource і коди збоїв (EngineFailureReason). Усе інше закрите за замовчуванням, і новий пакет теж: ядро, редактор, ui-kit, sdk, геометрія позначок, інший рушій. Чого рушію бракує, те додається в engine-contract, а не імпортується звідкись.",
      severity: "error",
      from: { path: "^packages/engine/([^/]+)/" },
      to: { path: "^(apps|packages)/", pathNot: ["^packages/engine/$1/", "^packages/engine-contract/src/"] },
    },
    {
      name: "engine-imports-contract-types-only",
      comment: "Рушії беруть з engine-contract лише типи (import type), тож у рантаймі від нього не залежать.",
      severity: "error",
      from: { path: "^packages/engine/" },
      to: { path: "^packages/engine-contract/", dependencyTypesNot: ["type-only"] },
    },
    {
      name: "engine-contract-has-no-dependencies",
      comment: "Контракт між ядром і рушіями ні від чого не залежить: його беруть обидві сторони.",
      severity: "error",
      from: { path: "^packages/engine-contract/src/", pathNot: "\\.test\\.ts$" },
      to: { pathNot: "^packages/engine-contract/src/" },
    },
    {
      name: "document-core-has-no-dependencies",
      comment: "Ядро документа не імпортує нічого поза собою, крім геометрії позначок і контракту з рушіями — обидва без залежностей: ні React, ні рушіїв, ні інших пакетів.",
      severity: "error",
      from: { path: "^packages/document-core/src/", pathNot: "\\.test\\.ts$|/testing/" },
      to: { pathNot: "^packages/(document-core|geometry|engine-contract)/src/" },
    },
    {
      name: "geometry-has-no-dependencies",
      comment: "Геометрія позначок (шляхи фігур) — чиста математика: її беруть і редактор, і ядро, тож вона сама не залежить ні від чого.",
      severity: "error",
      from: { path: "^packages/geometry/src/", pathNot: "\\.test\\.ts$" },
      to: { pathNot: "^packages/geometry/src/" },
    },
    {
      name: "no-analytics-sdk-in-editor",
      comment: "Редактор не знає системи аналітики хоста: події йдуть лише через каталог і map хоста.",
      severity: "error",
      from: { path: "^packages/" },
      to: {
        path: "(^|node_modules/)(@amplitude/|@segment/|@sentry/|@datadog/|@growthbook/|@vercel/analytics|@google-analytics/|mixpanel|posthog|react-ga|firebase|analytics-node)",
      },
    },
    {
      name: "ui-kit-knows-nothing-about-editor",
      severity: "error",
      from: { path: "^packages/ui-kit/" },
      to: { path: "^packages/(editor|document-core|sdk|engine)/" },
    },
    {
      name: "headless-entry-does-not-reach-react",
      comment: "Headless-вхід не досягає React і коду інтерфейсу навіть транзитивно.",
      severity: "error",
      from: { path: "^packages/sdk/src/headless\\.ts$" },
      // Reader-и малюють у canvas. Рушій може мати і reader, і page engine, тож межа — модуль reader-а, а не пакет.
      // Виняток — визначення помилки текстів: коди потрібні в `EditorFaultCode`, а сам модуль без React.
      to: {
        path: "(node_modules/react|^packages/(editor|ui-kit)/|^packages/engine/[^/]+/src/create-[^/]+-reader\\.ts$)",
        pathNot: "^packages/editor/src/shared/i18n/messages-error\\.ts$",
        reachable: true,
      },
    },
    {
      name: "locale-files-are-loaded-only-by-load-messages",
      comment:
        "Файли мов вантажить лише load-messages: англійську статично, решту окремими чанками на вимогу. Статичний імпорт будь-де ще вшив би мову в бандл кожного користувача. Імпорт лише типу не вантажить нічого.",
      severity: "error",
      from: { pathNot: "^packages/editor/src/shared/i18n/load-messages\\.ts$" },
      to: { path: "^packages/editor/src/shared/i18n/locales/[^/]+\\.json$", dependencyTypesNot: ["type-only"] },
    },
    forbidLayerImport("shared", ["entities", "features", "widgets", "surfaces", "app"]),
    forbidLayerImport("entities", ["features", "widgets", "surfaces", "app"]),
    forbidLayerImport("features", ["widgets", "surfaces", "app"]),
    forbidLayerImport("widgets", ["features", "surfaces", "app"]),
    forbidLayerImport("surfaces", ["app"]),
    forbidLayerImport("app", ["features", "widgets"]),
    {
      name: "slice-group-has-no-code",
      comment: "Папка-група лише об'єднує слайси: спільний код групи йде в entity чи shared, а не в саму папку.",
      severity: "error",
      from: {},
      to: { path: `${EDITOR}/[^/]+/(${SLICE_GROUP_LIST.join("|")})/[^/]+\\.[^/]+$` },
    },
    forbidCrossSliceImport("entities"),
    forbidCrossSliceImport("features"),
    forbidCrossSliceImport("widgets"),
    forbidCrossSliceImport("surfaces"),
    {
      name: "model-and-lib-have-no-react",
      comment: "Сегменти model і lib не імпортують React.",
      severity: "error",
      from: { path: `${EDITOR}/[^/]+/${SLICE}/(model|lib)/`, pathNot: "\\.test\\.ts$" },
      to: { path: "node_modules/(react|react-dom|zustand/react)" },
    },
    {
      name: "features-import-only-types-from-document",
      comment: "Фіча бере з ядра лише типи; змінює документ через entity document.",
      severity: "error",
      from: { path: `${EDITOR}/(features|widgets|surfaces)/` },
      to: { path: "^packages/document-core/", dependencyTypesNot: ["type-only"] },
    },
    {
      name: "document-session-is-internal-to-its-entity",
      comment: "Сесію документа напряму бачать лише app і сама entity document.",
      severity: "error",
      from: { path: `${EDITOR}/(features|widgets|surfaces)/` },
      to: { path: `${EDITOR}/entities/document/ui/DocumentSessionProvider` },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: { extensions: [".ts", ".tsx", ".js"] },
  },
};
