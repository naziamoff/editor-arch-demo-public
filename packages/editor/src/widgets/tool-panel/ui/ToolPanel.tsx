import { XIcon } from "@phosphor-icons/react";
import { useTranslations } from "use-intl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useActiveToolId } from "@/entities/tool/ui/use-active-tool-id";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import type { FunctionalEntry } from "@/shared/config/navigation";
import { FeatureErrorBoundary } from "@/shared/error-reporting/FeatureErrorBoundary";
import { findPanelTool } from "../lib/find-panel-tool";
import styles from "./ToolPanel.module.scss";

interface ToolPanelProps {
  /** The surface's blocks of tools, already without what the host turned off. */
  functionalList: readonly FunctionalEntry[];
}

/**
 * The panel at the right of the workspace: the active tool's own panel under the tool's name. Closing it turns the
 * tool off, as a second click on the tool's button does. No tool with a panel, no panel.
 */
export function ToolPanel({ functionalList }: ToolPanelProps) {
  const t = useTranslations();
  const activeToolId = useActiveToolId();
  const { deactivateTool } = useToolActions();
  const panelTool = findPanelTool(functionalList, activeToolId);

  if (panelTool === null) {
    return null;
  }

  const { featureId, look, ToolPanel: Panel } = panelTool;
  const title = t(look.labelKey);

  return (
    <aside className={styles.panel} aria-label={title} data-tool-panel={featureId}>
      <header className={styles.header}>
        <h2 className={styles.title}>{title}</h2>
        <ToolbarButton ariaLabel={t("toolPanel.close")} icon={<XIcon />} onClick={deactivateTool} />
      </header>
      <div className={styles.body}>
        <FeatureErrorBoundary featureId={featureId} slot="ToolPanel">
          <Panel />
        </FeatureErrorBoundary>
      </div>
    </aside>
  );
}
