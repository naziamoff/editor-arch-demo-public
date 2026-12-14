import { TrashIcon } from "@phosphor-icons/react";
import { useCallback, useEffect } from "react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { ToolbarDivider } from "@editor/ui-kit/ToolbarGroup";
import { useApplyChange } from "@/entities/document/ui/use-apply-change";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useTrack } from "@/shared/analytics/AnalyticsProvider";
import type { ObjectBarItemProps } from "@/shared/config/feature-definition";
import { useText } from "@/shared/i18n/use-text";
import { deleteObjectEvents } from "../config/events";
import { deleteObjectTexts } from "../config/texts";
import { deleteObject } from "../model/delete-object";
import { isDeleteShortcut } from "../model/is-delete-shortcut";

/** Last in the selected object's bar; Delete or Backspace does the same while the object is selected. */
export function DeleteObjectBarItem({ pageId, pageObject }: ObjectBarItemProps) {
  const { clearSelection } = useSelectionActions();
  const applyChange = useApplyChange();
  const pageIndex = usePageIndex(pageId);
  const track = useTrack(deleteObjectEvents);
  const text = useText(deleteObjectTexts);
  const objectId = pageObject.id;

  const deleteSelectedObject = useCallback(() => {
    clearSelection();
    void deleteObject({ commitChange: applyChange, track }, { pageId, objectId }, pageIndex);
  }, [clearSelection, applyChange, track, pageId, objectId, pageIndex]);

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
        ariaLabel={text("deleteObject.label")}
        icon={<TrashIcon />}
        tone="danger"
        onClick={deleteSelectedObject}
      />
    </>
  );
}
