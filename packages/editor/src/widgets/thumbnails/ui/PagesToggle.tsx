import { SidebarSimpleIcon } from "@phosphor-icons/react";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useCurrentPageId } from "@/entities/viewport/ui/use-current-page-id";
import { useTranslations } from "@/shared/i18n/use-translations";
import styles from "./PagesToggle.module.scss";

interface PagesToggleProps {
  isOpen: boolean;
  onToggle: () => void;
}

/** Shows and hides the page thumbnails; says which page is in view. */
export function PagesToggle({ isOpen, onToggle }: PagesToggleProps) {
  const pageIdList = useDocumentValue((snapshot) => snapshot.pageIdList);
  const currentPageId = useCurrentPageId();
  const t = useTranslations("pages");
  const pageNumber = Math.max(1, pageIdList.indexOf(currentPageId ?? "") + 1);
  const actionLabel = t(isOpen ? "hide" : "show");

  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={isOpen}
      aria-label={t("position", { page: pageNumber, total: pageIdList.length })}
      title={actionLabel}
      onClick={onToggle}
    >
      <SidebarSimpleIcon weight="duotone" className={styles.icon} />
      <span className={styles.label}>{t("label")}</span>
      <span className={styles.count} data-current-page-number={pageNumber}>
        {pageNumber} / {pageIdList.length}
      </span>
    </button>
  );
}
