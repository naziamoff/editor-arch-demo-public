import { useMemo, useState } from "react";
import { ToolbarGroup } from "@editor/ui-kit/ToolbarGroup";
import type { SurfaceProps, ToolbarGroupEntry, ToolbarGroupId } from "@/shared/config/feature-definition";
import { useText } from "@/shared/i18n/use-text";
import {
  selectEnabledFeatureList,
  toObjectBarItemList,
  toObjectInteractionList,
  toPageLayerList,
} from "@/shared/lib/select-enabled-feature-list";
import { toToolbarGroupList } from "@/shared/lib/to-toolbar-group-list";
import { PageView } from "@/widgets/page-view/ui/PageView";
import { PagesToggle } from "@/widgets/thumbnails/ui/PagesToggle";
import { Thumbnails } from "@/widgets/thumbnails/ui/Thumbnails";
import { Toolbar } from "@/widgets/toolbar/ui/Toolbar";
import { desktopFeatureList } from "../lib/feature-list";
import styles from "./DesktopSurface.module.scss";

function pickGroupList(groupList: ToolbarGroupEntry[], idList: ToolbarGroupId[]): ToolbarGroupEntry[] {
  return groupList.filter((group) => idList.includes(group.id));
}

/**
 * Pages float over a dotted canvas. Above them: the pages toggle on the left, the tools in the middle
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
  const toolbarGroupList = useMemo(() => toToolbarGroupList(featureList), [featureList]);
  const [isPagesOpen, setIsPagesOpen] = useState(true);
  const text = useText();

  return (
    <div className={styles.layout} data-surface="desktop">
      {isPagesOpen && <Thumbnails />}
      <main className={styles.stage}>
        <PageView
          pageLayerList={pageLayerList}
          objectInteractionList={objectInteractionList}
          objectBarItemList={objectBarItemList}
        />
        <div className={styles.toolbarRow}>
          <div className={styles.start}>
            <ToolbarGroup ariaLabel={text("pages.label")}>
              <PagesToggle isOpen={isPagesOpen} onToggle={() => setIsPagesOpen((isOpen) => !isOpen)} />
            </ToolbarGroup>
          </div>
          <div className={styles.center}>
            <Toolbar groupList={pickGroupList(toolbarGroupList, ["tools"])} ariaLabel={text("toolbar.tools")} />
          </div>
          <div className={styles.end}>
            <Toolbar
              groupList={pickGroupList(toolbarGroupList, ["history", "selection"])}
              ariaLabel={text("toolbar.changes")}
            />
          </div>
        </div>
        <div className={styles.bottomRow}>
          <Toolbar groupList={pickGroupList(toolbarGroupList, ["view"])} ariaLabel={text("toolbar.view")} />
        </div>
      </main>
    </div>
  );
}
