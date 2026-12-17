import { TrashIcon } from "@phosphor-icons/react";
import { useCallback, useEffect } from "react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import { useApplyChange } from "@/entities/document/ui/use-apply-change";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { ObjectBarItemProps } from "@/shared/config/feature-definition";
import { useTranslations } from "@/shared/i18n/use-translations";
import { deleteObject } from "../model/delete-object";
import { isDeleteShortcut } from "../model/is-delete-shortcut";

/** Last in the selected object's bar; Delete or Backspace does the same while the object is selected. */
export function DeleteObjectBarItem({ pageId, pageObject }: ObjectBarItemProps) {
  const { clearSelection } = useSelectionActions();
  const applyChange = useApplyChange();
  const pageIndex = usePageIndex(pageId);
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const t = useTranslations("deleteObject");
  const objectId = pageObject.id;

  const deleteSelectedObject = useCallback(() => {
    clearSelection();
    fireAndForget(() =>
      deleteObject({ commitChange: applyChange, notifyHostAboutEvent }, { pageId, objectId }, pageIndex),
    );
  }, [clearSelection, applyChange, notifyHostAboutEvent, pageId, objectId, pageIndex]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const targetTagName = event.target instanceof HTMLElement ? event.target.tagName : null;

      if (isDeleteShortcut({ key: event.key, targetTagName })) {
        deleteSelectedObject();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteSelectedObject]);

  return (
    <>
      <ToolbarDivider />
      <ToolbarButton
        ariaLabel={t("label")}
        icon={<TrashIcon />}
        tone="danger"
        onClick={deleteSelectedObject}
      />
    </>
  );
}
