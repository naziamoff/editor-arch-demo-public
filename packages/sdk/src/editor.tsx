import { createRoot } from "react-dom/client";
import { createDocumentSession, type DocumentSession } from "@editor/document/model/document-session";
import { EditorApp } from "@editor/editor/app/ui/EditorApp";
import type { RenderPage } from "@editor/editor/entities/document/ui/RendererProvider";
import { toEventCatalogEntryList } from "@editor/editor/shared/analytics/define-catalog";
import { EDITOR_EVENTS, eventCatalog, type Track } from "@editor/editor/shared/analytics/event-catalog";
import { createPdfjsReader } from "@editor/engine-reader-pdfjs/create-pdfjs-reader";
import { openPdflibWriter } from "@editor/engine-writer/create-pdflib-writer";
import { loadBundledFont } from "@editor/engine-writer/fonts/load-bundled-font";
import { createAnalyticsRouter } from "./analytics/create-analytics-router";
import type { EditorEventCatalogEntry, EditorHandle, EditorOptions } from "./contract/editor";
import { createErrorReporter } from "./error-reporting/create-error-reporter";
import sdkPackage from "../package.json";
import { withReporting } from "./error-reporting/with-reporting";

export type * from "./contract/editor";
export { describeFailure, EditorError } from "./error-reporting/describe-failure";

/** Every event name, in the catalog's shape: the host keys its handlers with them, `[EDITOR_EVENTS.text.added]: …`. */
export { EDITOR_EVENTS };

/** The catalog as data: every event with its description and payload fields, for a table analysts read. */
export const editorEventCatalog: EditorEventCatalogEntry[] = toEventCatalogEntryList(eventCatalog);

async function fileToBytes(file: File): Promise<Uint8Array> {
  const buffer = await file.arrayBuffer();

  return new Uint8Array(buffer);
}

export function mountEditor(container: HTMLElement, options: EditorOptions): EditorHandle {
  const mountedAt = performance.now();
  const emitEvent = createAnalyticsRouter(options.analytics, {
    knownNameList: editorEventCatalog.map((entry) => entry.name),
    isDev: import.meta.env.DEV,
  });
  const track: Track = emitEvent;
  // Set once the file has opened: the page count a report carries follows the document as it changes.
  let openSession: DocumentSession | null = null;
  const reporter = createErrorReporter({
    onError: (report) => options.onError(report),
    now: () => Math.round(performance.now() - mountedAt),
    context: () => ({
      editor: { version: sdkPackage.version },
      document: {
        byteLength: options.file.size,
        ...(openSession === null ? {} : { pageCount: openSession.getSnapshot().pageIdList.length }),
      },
    }),
  });
  const { reportError } = reporter;
  // A throw outside every feature's boundary takes the whole tree down: the host must hear of it, not only a
  // blank area. React no longer logs it itself once this is set; the host's onError does.
  const root = createRoot(container, {
    onUncaughtError: (error) => reportError(error, { operation: "editor.crash" }),
  });
  let isDestroyed = false;
  let isFirstPageShown = false;
  // Which step of opening the file is running, for a failure whose root says nothing of ours.
  let loadStep: "file.read" | "reader.open" | "reader.source" | "writer.open" | "session.create" = "file.read";

  const bootstrapPromise = (async () => {
    const bytes = await fileToBytes(options.file);

    loadStep = "reader.open";
    const reader = await createPdfjsReader(bytes);

    loadStep = "reader.source";
    const source = await reader.readPdfSource();

    loadStep = "writer.open";
    const writer = await openPdflibWriter({ bytes: source.rawBytes, source, loadFont: loadBundledFont });

    loadStep = "session.create";
    const session = createDocumentSession({
      writer,
      source,
      onBytesChange: (nextBytes) => reader.refresh(nextBytes),
      onDiagnostic: (error) => reportError(error, { operation: "document.recover" }),
    });

    return { session, reader };
  })();

  const renderEditor = ({ session, reader }: Awaited<typeof bootstrapPromise>) => {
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
        track(EDITOR_EVENTS.document.firstShown, { msSinceMount: Math.round(performance.now() - mountedAt) });
      }
    };

    root.render(
      <EditorApp
        session={withReporting(session, reporter)}
        renderPage={renderPage}
        locale={options.locale}
        enabledFeatureMap={options.features ?? {}}
        track={track}
        reportError={reportError}
      />,
    );
    const pageCount = session.getSnapshot().pageIdList.length;

    reporter.recordSuccess("document.load", { pageCount });
    track(EDITOR_EVENTS.document.opened, { pageCount });
  };

  // `exportDocument` still rejects with the cause: the host called it and catches it itself.
  void bootstrapPromise.then(renderEditor, (cause: unknown) => {
    if (isDestroyed) return;

    reportError(cause, { operation: "document.load", facts: { step: loadStep } });
  });

  return {
    exportDocument: async () => {
      const { session } = await bootstrapPromise;
      const bytes = await session.exportBytes();

      const copy = new Uint8Array(bytes.byteLength);

      copy.set(bytes);
      track(EDITOR_EVENTS.document.exported, { pageCount: session.getSnapshot().pageIdList.length });

      return new File([copy as BlobPart], options.file.name, { type: options.file.type });
    },
    destroy: () => {
      isDestroyed = true;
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
