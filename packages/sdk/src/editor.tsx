import { createRoot } from "react-dom/client";
import { createDocumentSession } from "@editor/document/model/document-session";
import { EditorApp } from "@editor/editor/app/ui/EditorApp";
import type { RenderPage } from "@editor/editor/entities/document/ui/RendererProvider";
import { toEventCatalogEntryList } from "@editor/editor/shared/analytics/define-catalog";
import { EDITOR_EVENTS, eventCatalog, type Track } from "@editor/editor/shared/analytics/event-catalog";
import type { ReportError } from "@editor/editor/shared/error-reporting/editor-error";
import { createPdfjsReader } from "@editor/engine-reader-pdfjs/create-pdfjs-reader";
import { openWorkerWriter } from "@editor/engine-writer/worker/open-worker-writer";
import WriterWorker from "@editor/engine-writer/worker/writer.worker?worker";
import { createAnalyticsRouter } from "./analytics/create-analytics-router";
import type { EditorEventCatalogEntry, EditorHandle, EditorOptions } from "./contract/editor";
import { toErrorReport } from "./error-reporting/to-error-report";

export type * from "./contract/editor";
export { EditorError } from "./error-reporting/to-error-report";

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
  const reportError: ReportError = (occurrence) => options.onError(toErrorReport(occurrence));
  const root = createRoot(container);
  let isDestroyed = false;
  let isFirstPageShown = false;

  const bootstrapPromise = (async () => {
    const bytes = await fileToBytes(options.file);
    const reader = await createPdfjsReader(bytes);
    const source = await reader.readPdfSource();
    // pdf-lib parses, rebuilds and saves in a worker, so a large file never holds up the page; fonts load there too.
    const writer = await openWorkerWriter({ worker: new WriterWorker({ name: "editor-writer" }), bytes: source.rawBytes, source });
    const session = createDocumentSession({
      writer,
      source,
      onBytesChange: (nextBytes) => reader.refresh(nextBytes),
    });

    return { session, reader };
  })();

  const renderEditor = ({ session, reader }: Awaited<typeof bootstrapPromise>) => {
    if (isDestroyed) return;

    const renderPage: RenderPage = async (pageId, canvas, renderOptions) => {
      await reader.renderPage(pageId, canvas, renderOptions);

      if (!isFirstPageShown) {
        isFirstPageShown = true;
        track(EDITOR_EVENTS.document.firstShown, { msSinceMount: Math.round(performance.now() - mountedAt) });
      }
    };

    root.render(
      <EditorApp
        session={session}
        renderPage={renderPage}
        locale={options.locale}
        enabledFeatureMap={options.features ?? {}}
        track={track}
        reportError={reportError}
      />,
    );
    track(EDITOR_EVENTS.document.opened, { pageCount: session.getSnapshot().pageIdList.length });
  };

  // `exportDocument` still rejects with the cause: the host called it and catches it itself.
  void bootstrapPromise.then(renderEditor, (cause: unknown) => {
    if (isDestroyed) return;

    reportError({ code: "document.load-failed", cause, context: { byteLength: options.file.size } });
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
