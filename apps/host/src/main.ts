import {
  EDITOR_EVENTS,
  EditorError,
  editorEventCatalog,
  mountEditor,
  type EditorAnalytics,
  type EditorFailure,
} from "@editor/sdk/editor";
import { headlessExecutor } from "@editor/sdk/headless";
import { printReport } from "./print-report";
import "./host.scss";

type EditorHandle = ReturnType<typeof mountEditor>;

function getElement<TElement extends HTMLElement>(id: string): TElement {
  const element = document.getElementById(id);

  if (element === null) {
    throw new Error(`Element #${id} is missing`);
  }

  return element as TElement;
}

const container = getElement<HTMLDivElement>("editor-container");
const mountButton = getElement<HTMLButtonElement>("mount");
const unmountButton = getElement<HTMLButtonElement>("unmount");
const exportButton = getElement<HTMLButtonElement>("export");
const splitButton = getElement<HTMLButtonElement>("split");
const featureCheckboxList = Array.from(document.querySelectorAll<HTMLInputElement>("[data-feature-id]"));
const narrowCheckbox = getElement<HTMLInputElement>("narrow");
const localeSelect = getElement<HTMLSelectElement>("locale");
const editorThemeSelect = getElement<HTMLSelectElement>("editor-theme");
const logList = getElement<HTMLOListElement>("log");
const fileInput = getElement<HTMLInputElement>("file-input");
const pickFileButton = getElement<HTMLButtonElement>("pick-file");
const resetFileButton = getElement<HTMLButtonElement>("reset-file");
const fileSourceLabel = getElement<HTMLSpanElement>("file-source");
const fileNameLabel = getElement<HTMLSpanElement>("file-name");
const hostRoot = getElement<HTMLElement>("host");
const panel = getElement<HTMLElement>("host-panel");
const panelToggle = getElement<HTMLButtonElement>("panel-toggle");

type FileSource = "demo" | "upload" | "export";

const fileSourceLabelMap: Record<FileSource, string> = {
  demo: "демо",
  upload: "свій",
  export: "експорт",
};

// A real host calls its own analytics here: amplitude.track(name, props).
function track(name: string, props: Record<string, unknown> = {}): void {
  log(`подія аналітики: ${name} ${JSON.stringify(props)}`);
}

/**
 * What the host does with each editor event it wants, under its own names, keyed by `EDITOR_EVENTS`: go to definition
 * on a key lands on the event in the editor's catalog. An event without a key is not sent; a removed event, or a payload
 * field a handler reads that is gone, breaks this object at compile time.
 */
const analytics: EditorAnalytics = {
  [EDITOR_EVENTS.document.opened]: (payload) => track("pdf_opened", payload),
  [EDITOR_EVENTS.document.firstShown]: (payload) => track("pdf_first_paint", payload),
  [EDITOR_EVENTS.document.exported]: (payload) => track("pdf_export_done", payload),
  [EDITOR_EVENTS.text.added]: (payload) => track("pdf_text_added", { chars: payload.length, lines: payload.lineCount }),
  [EDITOR_EVENTS.text.draftCancelled]: (payload) => payload.hadText && track("pdf_text_abandoned"),
  [EDITOR_EVENTS.text.edited]: (payload) => track(payload.origin === "added" ? "pdf_own_text_edited" : "pdf_text_edited", payload),
  [EDITOR_EVENTS.highlight.textAdded]: (payload) => track("pdf_highlight", { mode: "text", ...payload }),
  [EDITOR_EVENTS.highlight.areaAdded]: (payload) => track("pdf_highlight", { mode: "area", ...payload }),
  [EDITOR_EVENTS.shape.added]: (payload) => track("pdf_shape_added", { kind: payload.shapeKind }),
  [EDITOR_EVENTS.drawing.added]: (payload) => track("pdf_drawing_added", { brush: payload.brush }),
  [EDITOR_EVENTS.history.stepped]: (payload) => track(`pdf_${payload.direction}`),
  [EDITOR_EVENTS.functional.switched]: (payload) => track("pdf_functional_opened", { functional: payload.to }),
  [EDITOR_EVENTS.signSignature.committed]: (payload) => track("pdf_signed", { source: payload.source }),
  [EDITOR_EVENTS.signInitials.committed]: (payload) => track("pdf_initials_added", { all_pages: payload.allPages }),
  [EDITOR_EVENTS.signDate.committed]: (payload) => track("pdf_date_added", { format: payload.format }),
  // The host keeps deletions only from the first page.
  [EDITOR_EVENTS.object.deleted]: (payload) => payload.pageIndex === 0 && track("pdf_object_deleted"),
};

let editorHandle: EditorHandle | null = null;
// null means "use the bundled demo file".
let currentFile: File | null = null;

async function createSampleFile(): Promise<File> {
  const response = await fetch("/sample.pdf");
  const buffer = await response.arrayBuffer();

  return new File([buffer], "contract.pdf", { type: "application/pdf" });
}

function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = file.name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function setCurrentFile(file: File | null, source: FileSource): void {
  currentFile = file;
  fileSourceLabel.textContent = fileSourceLabelMap[source];
  fileNameLabel.textContent = file?.name ?? "contract.pdf";
  fileNameLabel.title = file?.name ?? "contract.pdf";
  resetFileButton.disabled = file === null;
}

async function resolveCurrentFile(): Promise<File> {
  return currentFile ?? (await createSampleFile());
}

function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function readEnabledFeatureMap(): Record<string, boolean> {
  return Object.fromEntries(
    featureCheckboxList.map((checkbox) => [checkbox.dataset.featureId ?? "", checkbox.checked]),
  );
}

function logChain(failure: Pick<EditorFailure, "chain">): void {
  failure.chain.forEach((frame, index) => {
    const line =
      frame.origin === "ours"
        ? `[${frame.layer}] ${frame.code} ${JSON.stringify(frame.facts)}`
        : `[foreign] ${frame.code}: ${frame.message}`;

    log(`  ${"  ".repeat(index)}└ ${line}`);
  });
}

function log(message: string): void {
  const item = document.createElement("li");
  const time = document.createElement("time");
  const text = document.createElement("span");

  time.textContent = new Date().toLocaleTimeString("uk-UA", { hour12: false });
  text.textContent = message;
  item.append(time, text);
  logList.prepend(item);
}

/**
 * With the editor mounted the host panel gives it the whole width: it slides away and a small toggle stays in the
 * corner. The toggle opens the panel over the editor rather than beside it, so the editor does not lay out again
 * each time; Escape, a click outside or the toggle closes it.
 */
function setPanelOpen(isOpen: boolean): void {
  hostRoot.classList.toggle("host--panel-open", isOpen);
  panelToggle.setAttribute("aria-expanded", String(isOpen));

  if (isOpen) {
    panel.focus({ preventScroll: true });
  }
}

function setPanelCollapsed(isCollapsed: boolean): void {
  // Focus inside the panel would be lost once it slides away: keep it on the toggle.
  const hadFocus = panel.contains(document.activeElement);

  hostRoot.classList.toggle("host--collapsed", isCollapsed);
  panelToggle.hidden = !isCollapsed;
  setPanelOpen(false);

  if (isCollapsed && hadFocus) {
    panelToggle.focus();
  }
}

function isPanelOverlayOpen(): boolean {
  return hostRoot.classList.contains("host--collapsed") && hostRoot.classList.contains("host--panel-open");
}

panelToggle.addEventListener("click", () => setPanelOpen(!isPanelOverlayOpen()));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && isPanelOverlayOpen()) {
    setPanelOpen(false);
    panelToggle.focus();
  }
});

document.addEventListener("pointerdown", (event) => {
  const target = event.target as Node;

  if (isPanelOverlayOpen() && !panel.contains(target) && !panelToggle.contains(target)) {
    setPanelOpen(false);
  }
});

function setMounted(isMounted: boolean): void {
  mountButton.disabled = isMounted;
  unmountButton.disabled = !isMounted;
  exportButton.disabled = !isMounted;
  setPanelCollapsed(isMounted);
}

async function mount(): Promise<void> {
  const file = await resolveCurrentFile();

  editorHandle = mountEditor(container, {
    file,
    locale: localeSelect.value === "en" ? "en" : "uk",
    features: readEnabledFeatureMap(),
    analytics,
    // A real host forwards it to its monitoring, e.g. Sentry:
    //   report.breadcrumbs.forEach(({ operation, ok, facts }) =>
    //     Sentry.addBreadcrumb({ category: "editor", message: operation, level: ok ? "info" : "error", data: facts }));
    //   Sentry.captureException(report.error, {
    //     level: report.severity, tags: { operation: report.operation, code: report.code }, contexts: { editor: report.facts },
    //   });
    // Sentry reads `report.error.cause` itself and shows the chain as linked exceptions.
    onError: (report) => {
      log(`збій редактора [${report.severity}] ${report.operation} → ${report.code}: ${report.message}`);
      logChain(report);
      log(`  до збою: ${report.breadcrumbs.map(({ operation, ok }) => `${operation}${ok ? "" : " ✗"}`).join(", ") || "—"}`);
      printReport(report);
    },
  });
  setMounted(true);
  log(`редактор змонтовано з файлом ${file.name}`);
}

function destroyEditor(): void {
  editorHandle?.destroy();
  editorHandle = null;
  log("редактор розмонтовано");
}

function unmount(): void {
  destroyEditor();
  setMounted(false);
}

// A new source file only reaches the editor through mount, so swap it in by remounting; the panel stays collapsed.
async function applyFileChange(): Promise<void> {
  if (editorHandle === null) {
    return;
  }

  destroyEditor();
  await mount();
}

mountButton.addEventListener("click", mount);
unmountButton.addEventListener("click", unmount);

pickFileButton.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];

  // Clear the value so picking the same file again still fires "change".
  fileInput.value = "";

  if (file === undefined) {
    return;
  }

  if (!isPdfFile(file)) {
    log(`файл ${file.name} не PDF — пропущено`);
    return;
  }

  setCurrentFile(file, "upload");
  log(`хост обрав свій файл ${file.name}, ${file.size} байт`);
  await applyFileChange();
});

resetFileButton.addEventListener("click", async () => {
  setCurrentFile(null, "demo");
  log("хост повернувся до демо-файлу");
  await applyFileChange();
});

exportButton.addEventListener("click", async () => {
  if (editorHandle === null) {
    return;
  }

  let exportedFile: File;

  try {
    exportedFile = await editorHandle.exportDocument();
  } catch (error) {
    // The host called it, so the failure comes back to it as a rejection with an EditorError, not through onError.
    if (!(error instanceof EditorError)) throw error;

    log(`експорт не вдався: ${error.message}`);
    logChain(error);
    return;
  }

  setCurrentFile(exportedFile, "export");
  log(`хост отримав файл ${exportedFile.name}, ${exportedFile.size} байт`);
  downloadFile(exportedFile);
});

splitButton.addEventListener("click", async () => {
  try {
    const partList = await headlessExecutor.split(await resolveCurrentFile(), [
      { from: 1, to: 1 },
      { from: 2, to: 3 },
    ]);

    log(`headless-поділ: ${partList.map((part) => `${part.name} (${part.size} байт)`).join(", ")}`);
    partList.forEach(downloadFile);
  } catch (error) {
    // A user's own file may have fewer than 3 pages for the fixed ranges above.
    if (!(error instanceof EditorError)) throw error;

    log(`headless-поділ не вдався: ${error.message}`);
    logChain(error);
  }
});

narrowCheckbox.addEventListener("change", () => {
  container.classList.toggle("host__container--narrow", narrowCheckbox.checked);
});

// The editor gets no theme parameter: the host declares the editor's tokens (editor-themes.scss) above it, and they win
// over the standalone values. So a theme switches on the fly, without a remount.
editorThemeSelect.addEventListener("change", () => {
  if (editorThemeSelect.value === "") {
    delete hostRoot.dataset.editorTheme;
  } else {
    hostRoot.dataset.editorTheme = editorThemeSelect.value;
  }
});

// The same catalog as data: what an analytics table is built from.
log(`каталог подій редактора: ${editorEventCatalog.map((entry) => entry.name).join(", ")}`);
