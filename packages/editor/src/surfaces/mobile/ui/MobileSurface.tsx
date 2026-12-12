import { useMemo } from "react";
import type { SurfaceProps } from "@/shared/config/feature-definition";
import { useText } from "@/shared/i18n/use-text";
import {
  selectEnabledFeatureList,
  toObjectBarItemList,
  toObjectInteractionList,
  toPageLayerList,
} from "@/shared/lib/select-enabled-feature-list";
import { toToolbarGroupList } from "@/shared/lib/to-toolbar-group-list";
import { PageView } from "@/widgets/page-view/ui/PageView";
import { Toolbar } from "@/widgets/toolbar/ui/Toolbar";
import { mobileFeatureList } from "../lib/feature-list";
import styles from "./MobileSurface.module.scss";

export function MobileSurface({ enabledFeatureMap }: SurfaceProps) {
  const featureList = useMemo(
    () => selectEnabledFeatureList(mobileFeatureList, enabledFeatureMap),
    [enabledFeatureMap],
  );
  const pageLayerList = useMemo(() => toPageLayerList(featureList), [featureList]);
  const objectInteractionList = useMemo(() => toObjectInteractionList(featureList), [featureList]);
  const objectBarItemList = useMemo(() => toObjectBarItemList(featureList), [featureList]);
  const toolbarGroupList = useMemo(() => toToolbarGroupList(featureList), [featureList]);
  const text = useText();

  return (
    <div className={styles.layout} data-surface="mobile">
      <PageView
          pageLayerList={pageLayerList}
          objectInteractionList={objectInteractionList}
          objectBarItemList={objectBarItemList}
        />
      <footer className={styles.toolbar}>
        <Toolbar groupList={toolbarGroupList} ariaLabel={text("toolbar.tools")} />
      </footer>
    </div>
  );
}
