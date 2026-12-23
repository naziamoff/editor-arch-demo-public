import { useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { ToolbarGroup } from "@editor/ui-kit/ToolbarGroup";
import { historyFeature } from "@/features/history/ui/history-feature";
import { zoomFeature } from "@/features/zoom/ui/zoom-feature";
import type { SurfaceProps } from "@/shared/config/feature-definition";
import { FeatureErrorBoundary } from "@/shared/error-reporting/FeatureErrorBoundary";
import {
  selectEnabledFeatureList,
  toObjectBarItemList,
  toObjectInteractionList,
  toPageLayerList,
} from "@/shared/lib/select-enabled-feature-list";
import { isFeatureEnabled, selectEnabledNavigation } from "@/shared/lib/select-enabled-navigation";
import { FunctionalRail } from "@/widgets/functional-rail/ui/FunctionalRail";
import { useKeepFunctionalAvailable } from "@/widgets/functional-rail/ui/use-keep-functional-available";
import { PageView } from "@/widgets/page-view/ui/PageView";
import { PagesToggle } from "@/widgets/thumbnails/ui/PagesToggle";
import { Thumbnails } from "@/widgets/thumbnails/ui/Thumbnails";
import { ToolPanel } from "@/widgets/tool-panel/ui/ToolPanel";
import { Toolbar } from "@/widgets/toolbar/ui/Toolbar";
import { desktopFeatureList } from "../lib/feature-list";
import { desktopNavigation } from "../lib/navigation";
import styles from "./DesktopSurface.module.scss";

/**
 * Three columns: the rail of tool blocks, the page thumbnails, the workspace; a fourth at the right while the
 * active tool has a panel. Pages float over a dotted canvas. Above them: the pages toggle on the left, the tools in the middle
 * (their options bar hangs under them), history and selection actions on the right; zoom sits at the bottom.
 */
export function DesktopSurface({ enabledFeatureMap }: SurfaceProps) {
  const featureList = useMemo(
    () => selectEnabledFeatureList(desktopFeatureList, enabledFeatureMap),
    [enabledFeatureMap],
  );
  const pageLayerList = useMemo(() => toPageLayerList(featureList), [featureList]);
  const objectInteractionList = useMemo(() => toObjectInteractionList(featureList), [featureList]);
  const objectBarItemList = useMemo(() => toObjectBarItemList(featureList), [featureList]);
  const functionalList = useMemo(
    () => selectEnabledNavigation(desktopNavigation, enabledFeatureMap),
    [enabledFeatureMap],
  );
  const isHistoryEnabled = isFeatureEnabled(historyFeature, enabledFeatureMap);
  const isZoomEnabled = isFeatureEnabled(zoomFeature, enabledFeatureMap);
  const [isPagesOpen, setIsPagesOpen] = useState(true);
  const t = useTranslations();

  useKeepFunctionalAvailable(functionalList);

  return (
    <div className={styles.layout} data-surface="desktop">
      <FunctionalRail functionalList={functionalList} />
      {isPagesOpen && <Thumbnails />}
      <main className={styles.stage}>
        <PageView
          pageLayerList={pageLayerList}
          objectInteractionList={objectInteractionList}
          objectBarItemList={objectBarItemList}
        />
        <div className={styles.toolbarRow}>
          <div className={styles.start}>
            <ToolbarGroup ariaLabel={t("pages.label")}>
              <PagesToggle isOpen={isPagesOpen} onToggle={() => setIsPagesOpen((isOpen) => !isOpen)} />
            </ToolbarGroup>
          </div>
          <div className={styles.center}>
            <Toolbar functionalList={functionalList} ariaLabel={t("toolbar.tools")} />
          </div>
          <div className={styles.end}>
            {isHistoryEnabled && (
              <ToolbarGroup ariaLabel={t("toolbar.changes")}>
                <FeatureErrorBoundary featureId={historyFeature.id} slot="ToolbarItem">
                  <historyFeature.ToolbarItem />
                </FeatureErrorBoundary>
              </ToolbarGroup>
            )}
          </div>
        </div>
        <div className={styles.bottomRow}>
          {isZoomEnabled && (
            <ToolbarGroup ariaLabel={t("toolbar.view")}>
              <FeatureErrorBoundary featureId={zoomFeature.id} slot="ToolbarItem">
                <zoomFeature.ToolbarItem />
              </FeatureErrorBoundary>
            </ToolbarGroup>
          )}
        </div>
      </main>
      <ToolPanel functionalList={functionalList} />
    </div>
  );
}
