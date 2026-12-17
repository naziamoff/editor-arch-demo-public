import { createRoot } from "react-dom/client";
import { createDocumentSession, type DocumentSession } from "@editor/document/model/document-session";
import { EditorApp } from "@editor/editor/app/ui/EditorApp";
import type { RenderPage } from "@editor/editor/entities/document/ui/RendererProvider";
import { toEventCatalogEntryList } from "@editor/editor/shared/events/define-catalog";
import { EDITOR_EVENTS, eventCatalog, type NotifyHostAboutEvent } from "@editor/editor/shared/events/event-catalog";
import { DEFAULT_MESSAGES, loadMessages } from "@editor/editor/shared/i18n/load-messages";
import { DEFAULT_LOCALE, EDITOR_LOCALE_LIST } from "@editor/editor/shared/i18n/locales";
import { createPdfjsReader } from "@editor/engine-pdfjs/create-pdfjs-reader";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import { openPdflibWriter } from "@editor/engine-pdflib/create-pdflib-writer";
import { loadBundledFont } from "@editor/engine-pdflib/fonts/load-bundled-font";
import { createEventsChannel } from "./events/create-events-channel";
import type { EditorEventCatalogEntry, EditorInstance, EditorOptions } from "./contract/editor";
import { createErrorReporter } from "./error-reporting/create-error-reporter";
import { toEditorError } from "./error-reporting/describe-failure";
import { withErrorReporting } from "./error-reporting/with-error-reporting";

export type * from "./contract/editor";
export { EditorError } from "./error-reporting/describe-failure";

/** Every event name, in the catalog's shape: the host subscribes with them, `editor.eventsChannel.on(EDITOR_EVENTS.text.added, …)`. */
export { EDITOR_EVENTS };

/** The languages `EditorOptions.locale` takes. */
export { EDITOR_LOCALE_LIST };

/** The catalog as data: every event with its description and payload fields, for a table analysts read. */
export const editorEventCatalog: EditorEventCatalogEntry[] = toEventCatalogEntryList(eventCatalog);

async function fileToBytes(file: File): Promise<Uint8Array> {
  const buffer = await file.arrayBuffer();

  return new Uint8Array(buffer);
}

export function mountEditor(container: HTMLElement, options: EditorOptions): EditorInstance {
  const mountedAt = performance.now();
  const eventsChannel = createEventsChannel({
    knownNameList: editorEventCatalog.map((entry) => entry.name),
    isDev: import.meta.env.DEV,
  });
  const notifyHostAboutEvent: NotifyHostAboutEvent = eventsChannel.emit;
  // Set once the file has opened: the page count a report carries follows the document as it changes.
  let openSession: DocumentSession | null = null;
  const reporter = createErrorReporter({
    onError: (report) => options.onError(report),
    now: () => Math.round(performance.now() - mountedAt),
    context: () => ({
      document: {
        byteLength: options.file.size,
        ...(openSession === null ? {} : { pageCount: openSession.getSnapshot().pageIdList.length }),
      },
    }),
  });
  const { reportError } = reporter;
  // What the writer did worse than asked, until the operation it came with settles (see `withErrorReporting`).
  const degradationList: EngineDegradation[] = [];
  // A throw outside every feature's boundary takes the whole tree down: the host must hear of it, not only a
  // blank area. React no longer logs it itself once this is set; the host's onError does.
  const root = createRoot(container, {
    onUncaughtError: (error) => reportError(error, { operation: "editor.crash" }),
  });
  let isDestroyed = false;
  let isFirstPageShown = false;
  // Which step of opening the file is running, for a failure whose root says nothing of ours.
  let loadStep: "file.read" | "reader.open" | "reader.source" | "writer.open" | "session.create" = "file.read";

  // The texts load alongside the file, so they rarely add to the wait. Without them the editor goes on in the source
  // language, dates included, rather than in two languages at once.
  const i18nPromise = loadMessages(options.locale).then(
    (messages) => ({ locale: options.locale, messages }),
    (error: unknown) => {
      reportError(error, { operation: "messages.load", facts: { locale: String(options.locale) } });

      return { locale: DEFAULT_LOCALE, messages: DEFAULT_MESSAGES };
    },
  );

  const bootstrapPromise = (async () => {
    const bytes = await fileToBytes(options.file);

    loadStep = "reader.open";
    const reader = await createPdfjsReader(bytes);

    loadStep = "reader.source";
    const source = await reader.readPdfSource();

    loadStep = "writer.open";
    const writer = await openPdflibWriter({
      bytes: source.rawBytes,
      source,
      loadFont: loadBundledFont,
      onDegraded: (degradation) => degradationList.push(degradation),
    });

    loadStep = "session.create";
    const session = createDocumentSession({
      writer,
      source,
      onBytesChange: (nextBytes) => reader.refresh(nextBytes),
      onRollbackFailed: (error) => reportError(error, { operation: "document.recover" }),
    });

    return { session, reader };
  })();

  const renderEditor = (
    { session, reader }: Awaited<typeof bootstrapPromise>,
    { locale, messages }: Awaited<typeof i18nPromise>,
  ) => {
    if (isDestroyed) return;

    openSession = session;

    const renderPage: RenderPage = async (pageId, canvas, renderOptions) => {
      try {
        await reader.renderPage(pageId, canvas, renderOptions);
      } catch (error) {
        // A render a newer one superseded is not a failure: the page is being drawn again.
        if (!renderOptions.signal?.aborted) {
          const pageIndex = session.getSnapshot().pageIdList.indexOf(pageId);

          reportError(error, { operation: "page.render", facts: { pageIndex, scale: renderOptions.scale } });
        }

        throw error;
      }

      if (!isFirstPageShown) {
        isFirstPageShown = true;
        notifyHostAboutEvent(EDITOR_EVENTS.document.firstShown, {
          msSinceMount: Math.round(performance.now() - mountedAt),
        });
      }
    };

    root.render(
      <EditorApp
        session={withErrorReporting(session, reporter, degradationList)}
        renderPage={renderPage}
        locale={locale}
        messages={messages}
        enabledFeatureMap={options.features ?? {}}
        notifyHostAboutEvent={notifyHostAboutEvent}
        reportError={reportError}
        reportWarning={reporter.reportWarning}
      />,
    );
    const pageCount = session.getSnapshot().pageIdList.length;

    reporter.recordSuccess("document.load", { pageCount });
    notifyHostAboutEvent(EDITOR_EVENTS.document.opened, { pageCount });
  };

  // `exportDocument` rejects too, with an `EditorError`: the host called it and catches it itself.
  void Promise.all([bootstrapPromise, i18nPromise]).then(
    ([loaded, i18n]) => renderEditor(loaded, i18n),
    (cause: unknown) => {
      if (isDestroyed) return;

      reportError(cause, { operation: "document.load", facts: { step: loadStep } });
    },
  );

  return {
    eventsChannel: eventsChannel.events,
    exportDocument: async () => {
      let bytes: Uint8Array;
      let pageCount: number;

      try {
        const { session } = await bootstrapPromise;

        bytes = await session.exportBytes();
        pageCount = session.getSnapshot().pageIdList.length;
      } catch (error) {
        throw toEditorError(error);
      }

      const copy = new Uint8Array(bytes.byteLength);

      copy.set(bytes);
      notifyHostAboutEvent(EDITOR_EVENTS.document.exported, { pageCount });

      return new File([copy as BlobPart], options.file.name, { type: options.file.type });
    },
    destroy: () => {
      isDestroyed = true;
      // First: closing the session and the reader below may fail what is still running, and that is not a bug.
      reporter.stop();
      eventsChannel.close();
      root.unmount();
      void bootstrapPromise.then(
        ({ session, reader }) => {
          session.destroy();
          reader.close();
        },
        // Nothing to close: the failure was reported when it happened.
        () => undefined,
      );
    },
  };
}
