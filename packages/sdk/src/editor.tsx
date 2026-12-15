import { createRoot } from "react-dom/client";
import { createDocumentSession } from "@editor/document/model/document-session";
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

export type * from "./contract/editor";
export { EditorError } from "./error-reporting/describe-failure";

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
  // The instance's one sink. Nothing reports to it yet: the call sites come separately.
  const reporter = createErrorReporter({
    onError: (report) => options.onError(report),
    now: () => Math.round(performance.now() - mountedAt),
    context: () => ({ document: { byteLength: options.file.size } }),
  });
  const root = createRoot(container);
  let isDestroyed = false;
  let isFirstPageShown = false;

  const bootstrapPromise = (async () => {
    const bytes = await fileToBytes(options.file);
    const reader = await createPdfjsReader(bytes);
    const source = await reader.readPdfSource();
    const writer = await openPdflibWriter({ bytes: source.rawBytes, source, loadFont: loadBundledFont });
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
        reportError={reporter.reportError}
      />,
    );
    track(EDITOR_EVENTS.document.opened, { pageCount: session.getSnapshot().pageIdList.length });
  };

  // A file that does not open shows nothing yet; reporting it comes with the call sites.
  void bootstrapPromise.then(renderEditor, () => undefined);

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
