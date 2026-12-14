import { useRef, useState } from "react";
import type { DocumentSession } from "@editor/document/model/document-session";
import { DocumentSessionProvider } from "@/entities/document/ui/DocumentSessionProvider";
import { RendererProvider, type RenderPage } from "@/entities/document/ui/RendererProvider";
import { createFunctionalStore } from "@/entities/functional/model/functional-store";
import { FunctionalStoreProvider } from "@/entities/functional/ui/FunctionalStoreProvider";
import { PageObjectTypeRegistryProvider } from "@/entities/page-object/ui/PageObjectTypeRegistryProvider";
import { createSelectionStore } from "@/entities/selection/model/selection-store";
import { SelectionStoreProvider } from "@/entities/selection/ui/SelectionStoreProvider";
import { createToolPresetStore } from "@/entities/tool-preset/model/tool-preset-store";
import { ToolPresetStoreProvider } from "@/entities/tool-preset/ui/ToolPresetStoreProvider";
import { createToolStore } from "@/entities/tool/model/tool-store";
import { ToolStoreProvider } from "@/entities/tool/ui/ToolStoreProvider";
import { createViewportStore } from "@/entities/viewport/model/viewport-store";
import { ViewportStoreProvider } from "@/entities/viewport/ui/ViewportStoreProvider";
import { AnalyticsProvider } from "@/shared/analytics/AnalyticsProvider";
import type { EmitEvent } from "@/shared/analytics/define-catalog";
import type { EnabledFeatureMap } from "@/shared/config/feature-definition";
import { ErrorReportingProvider } from "@/shared/error-reporting/ErrorReportingProvider";
import type { ReportError } from "@/shared/error-reporting/editor-error";
import { FeatureStoreRegistryProvider } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import { useIsNarrow } from "@/shared/hooks/use-is-narrow";
import { TextProvider } from "@/shared/i18n/TextProvider";
import type { Locale } from "@/shared/i18n/text-dictionary";
import { DesktopSurface } from "@/surfaces/desktop/ui/DesktopSurface";
import { MobileSurface } from "@/surfaces/mobile/ui/MobileSurface";
import { PAGE_OBJECT_TYPE_REGISTRY } from "../config/page-object-type-registry";
import { TEXT_DICTIONARY } from "../config/text-dictionary";
import styles from "./EditorApp.module.scss";

const MOBILE_MAX_WIDTH = 560;

interface EditorAppProps {
  session: DocumentSession;
  renderPage: RenderPage;
  locale: Locale;
  enabledFeatureMap: EnabledFeatureMap;
  /** Receives every event a slice tracked, under its full name. */
  emitEvent: EmitEvent;
  /** Receives every failure the editor caught; the sdk turns it into the host's report. */
  reportError: ReportError;
}

export function EditorApp({ session, renderPage, locale, enabledFeatureMap, emitEvent, reportError }: EditorAppProps) {
  const [toolStore] = useState(createToolStore);
  const [toolPresetStore] = useState(createToolPresetStore);
  const [selectionStore] = useState(createSelectionStore);
  const [viewportStore] = useState(createViewportStore);
  const [functionalStore] = useState(createFunctionalStore);
  const rootRef = useRef<HTMLDivElement>(null);
  const isNarrow = useIsNarrow(rootRef, MOBILE_MAX_WIDTH);
  const Surface = isNarrow ? MobileSurface : DesktopSurface;

  return (
    <ErrorReportingProvider reportError={reportError}>
      <AnalyticsProvider emitEvent={emitEvent}>
        <TextProvider locale={locale} dictionary={TEXT_DICTIONARY}>
          <DocumentSessionProvider session={session}>
            <PageObjectTypeRegistryProvider registry={PAGE_OBJECT_TYPE_REGISTRY}>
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
            </PageObjectTypeRegistryProvider>
          </DocumentSessionProvider>
        </TextProvider>
      </AnalyticsProvider>
    </ErrorReportingProvider>
  );
}
