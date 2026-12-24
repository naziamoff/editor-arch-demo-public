import { XIcon } from "@phosphor-icons/react";
import { useTranslations } from "use-intl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { ToolbarDivider, ToolbarGroup } from "@editor/ui-kit/ToolbarGroup";
import type { PageId } from "@editor/document/model/primitive";
import type { PageActionEntry } from "@/shared/config/feature-definition";
import { FeatureErrorBoundary } from "@/shared/error-reporting/FeatureErrorBoundary";
import styles from "./PageGrid.module.scss";

interface PagesBarProps {
  selectedPageIdList: readonly PageId[];
  isAllSelected: boolean;
  pageActionList: readonly PageActionEntry[];
  onSelectAll(): void;
  onClearSelection(): void;
}

/**
 * The bar over the grid, where the toolbar stands in the other blocks: how many pages are selected and what can be
 * done to them. With nothing selected it says how to select.
 */
export function PagesBar({ selectedPageIdList, isAllSelected, pageActionList, onSelectAll, onClearSelection }: PagesBarProps) {
  const t = useTranslations("pageGrid");

  return (
    <div className={styles.barAnchor}>
      <ToolbarGroup ariaLabel={t("barLabel")} className={styles.bar}>
        {selectedPageIdList.length === 0 ? (
          <span className={styles.note}>{t("hint")}</span>
        ) : (
          <>
            <span className={styles.count} role="status">
              {t("selectedCount", { count: selectedPageIdList.length })}
            </span>
            {!isAllSelected && <ToolbarButton label={t("selectAll")} shortcut="⌘A" onClick={onSelectAll} />}
            <ToolbarDivider />
            {pageActionList.map(({ id, PageAction }) => (
              <FeatureErrorBoundary key={id} featureId={id} slot="PageAction">
                <PageAction pageIdList={selectedPageIdList} placement="bar" />
              </FeatureErrorBoundary>
            ))}
            <ToolbarDivider />
            <ToolbarButton ariaLabel={t("clearSelection")} icon={<XIcon />} shortcut="Esc" onClick={onClearSelection} />
          </>
        )}
      </ToolbarGroup>
    </div>
  );
}
