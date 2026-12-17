import { useRef, useState } from "react";
import type { DocumentSession } from "@editor/document/model/document-session";
import { DocumentSessionProvider } from "@/entities/document/ui/DocumentSessionProvider";
import { createFunctionalStore } from "@/entities/functional/model/functional-store";
import { FunctionalStoreProvider } from "@/entities/functional/ui/FunctionalStoreProvider";
import { RendererProvider, type RenderPage } from "@/entities/document/ui/RendererProvider";
import { createSelectionStore } from "@/entities/selection/model/selection-store";
import { SelectionStoreProvider } from "@/entities/selection/ui/SelectionStoreProvider";
import { createToolStore } from "@/entities/tool/model/tool-store";
import { ToolStoreProvider } from "@/entities/tool/ui/ToolStoreProvider";
import { createToolPresetStore } from "@/entities/tool-preset/model/tool-preset-store";
import { ToolPresetStoreProvider } from "@/entities/tool-preset/ui/ToolPresetStoreProvider";
import { createViewportStore } from "@/entities/viewport/model/viewport-store";
import { ViewportStoreProvider } from "@/entities/viewport/ui/ViewportStoreProvider";
import { HostEventsProvider } from "@/shared/events/HostEventsProvider";
import type { NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import type { EnabledFeatureMap } from "@/shared/config/feature-definition";
import type { ReportError, ReportWarning } from "@/shared/error-reporting/editor-operation";
import { ErrorReportingProvider } from "@/shared/error-reporting/ErrorReportingProvider";
import { FeatureStoreRegistryProvider } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import { useIsNarrow } from "@/shared/hooks/use-is-narrow";
import type { EditorLocale } from "@/shared/i18n/locales";
import { I18nProvider } from "@/shared/i18n/I18nProvider";
import type { Messages } from "@/shared/i18n/messages";
import { DesktopSurface } from "@/surfaces/desktop/ui/DesktopSurface";
import { MobileSurface } from "@/surfaces/mobile/ui/MobileSurface";
import styles from "./EditorApp.module.scss";

const MOBILE_MAX_WIDTH = 560;

interface EditorAppProps {
  session: DocumentSession;
  renderPage: RenderPage;
  locale: EditorLocale;
  /** The texts in `locale`, loaded before the editor is rendered. */
  messages: Messages;
  enabledFeatureMap: EnabledFeatureMap;
  /** Receives every event a feature notified the host about, under its full name. */
  notifyHostAboutEvent: NotifyHostAboutEvent;
  /** Receives every failure the editor caught; the sdk turns it into the host's report. */
  reportError: ReportError;
  /** Receives what the editor did worse than asked, such as a text shown in English. */
  reportWarning: ReportWarning;
}

export function EditorApp({
  session,
  renderPage,
  locale,
  messages,
  enabledFeatureMap,
  notifyHostAboutEvent,
  reportError,
  reportWarning,
}: EditorAppProps) {
  const [toolStore] = useState(createToolStore);
  const [toolPresetStore] = useState(createToolPresetStore);
  const [selectionStore] = useState(createSelectionStore);
  const [viewportStore] = useState(createViewportStore);
  const [functionalStore] = useState(createFunctionalStore);
  const rootRef = useRef<HTMLDivElement>(null);
  const isNarrow = useIsNarrow(rootRef, MOBILE_MAX_WIDTH);
  const Surface = isNarrow ? MobileSurface : DesktopSurface;

  return (
    <ErrorReportingProvider reportError={reportError} reportWarning={reportWarning}>
      <HostEventsProvider notifyHostAboutEvent={notifyHostAboutEvent}>
        <I18nProvider locale={locale} messages={messages}>
          <DocumentSessionProvider session={session}>
            <RendererProvider renderPage={renderPage}>
              <ToolStoreProvider store={toolStore}>
                <ToolPresetStoreProvider store={toolPresetStore}>
                  <SelectionStoreProvider store={selectionStore}>
                    <ViewportStoreProvider store={viewportStore}>
                      <FunctionalStoreProvider store={functionalStore}>
                        <FeatureStoreRegistryProvider>
                          <div ref={rootRef} className={styles.editor}>
                            <Surface enabledFeatureMap={enabledFeatureMap} />
                          </div>
                        </FeatureStoreRegistryProvider>
                      </FunctionalStoreProvider>
                    </ViewportStoreProvider>
                  </SelectionStoreProvider>
                </ToolPresetStoreProvider>
              </ToolStoreProvider>
            </RendererProvider>
          </DocumentSessionProvider>
        </I18nProvider>
      </HostEventsProvider>
    </ErrorReportingProvider>
  );
}
