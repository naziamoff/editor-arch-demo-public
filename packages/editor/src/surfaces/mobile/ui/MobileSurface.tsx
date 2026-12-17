import { useMemo } from "react";
import { historyFeature } from "@/features/history/ui/history-feature";
import type { SurfaceProps } from "@/shared/config/feature-definition";
import { FeatureErrorBoundary } from "@/shared/error-reporting/FeatureErrorBoundary";
import { useTranslations } from "@/shared/i18n/use-translations";
import {
  selectEnabledFeatureList,
  toObjectBarItemList,
  toObjectInteractionList,
  toPageLayerList,
} from "@/shared/lib/select-enabled-feature-list";
import { isFeatureEnabled, selectEnabledNavigation } from "@/shared/lib/select-enabled-navigation";
import { FunctionalSwitch } from "@/widgets/functional-rail/ui/FunctionalSwitch";
import { useKeepFunctionalAvailable } from "@/widgets/functional-rail/ui/use-keep-functional-available";
import { PageView } from "@/widgets/page-view/ui/PageView";
import { Toolbar } from "@/widgets/toolbar/ui/Toolbar";
import { mobileFeatureList } from "../lib/feature-list";
import { mobileNavigation } from "../lib/navigation";
import styles from "./MobileSurface.module.scss";

export function MobileSurface({ enabledFeatureMap }: SurfaceProps) {
  const featureList = useMemo(
    () => selectEnabledFeatureList(mobileFeatureList, enabledFeatureMap),
    [enabledFeatureMap],
  );
  const pageLayerList = useMemo(() => toPageLayerList(featureList), [featureList]);
  const objectInteractionList = useMemo(() => toObjectInteractionList(featureList), [featureList]);
  const objectBarItemList = useMemo(() => toObjectBarItemList(featureList), [featureList]);
  const functionalList = useMemo(
    () => selectEnabledNavigation(mobileNavigation, enabledFeatureMap),
    [enabledFeatureMap],
  );
  const t = useTranslations("toolbar");

  useKeepFunctionalAvailable(functionalList);

  return (
    <div className={styles.layout} data-surface="mobile">
      <PageView
        pageLayerList={pageLayerList}
        objectInteractionList={objectInteractionList}
        objectBarItemList={objectBarItemList}
      />
      <footer className={styles.toolbar}>
        <FunctionalSwitch functionalList={functionalList} />
        <Toolbar
          functionalList={functionalList}
          ariaLabel={t("tools")}
          // One capsule on a narrow screen: history comes first, before Select.
          start={
            isFeatureEnabled(historyFeature, enabledFeatureMap) ? (
              <FeatureErrorBoundary featureId={historyFeature.id} slot="ToolbarItem">
                <historyFeature.ToolbarItem />
              </FeatureErrorBoundary>
            ) : undefined
          }
        />
      </footer>
    </div>
  );
}
