import { TrashIcon } from "@phosphor-icons/react";
import { useCallback } from "react";
import { useTranslations } from "use-intl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import type { PageActionProps } from "@/shared/config/feature-definition";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { usePlainKeyShortcut } from "@/shared/hooks/use-plain-key-shortcut";
import { canDeletePages, deletePages } from "../model/delete-pages";

/**
 * Takes the pages out of the document, at once and without asking: Undo brings them back. In the bar, Delete and
 * Backspace do the same. With every page selected it says why it cannot.
 */
export function DeletePagesAction({ pageIdList, placement }: PageActionProps) {
  const documentPageCount = useDocumentValue((snapshot) => snapshot.pageIdList.length);
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const t = useTranslations("deletePages");
  const isPossible = canDeletePages(pageIdList, documentPageCount);

  const remove = useCallback(() => {
    if (!isPossible) return;

    fireAndForget(() => deletePages({ commitChange: submitChange, notifyHostAboutEvent }, pageIdList));
  }, [isPossible, fireAndForget, submitChange, notifyHostAboutEvent, pageIdList]);

  usePlainKeyShortcut(["Delete", "Backspace"], remove, placement === "bar");

  if (placement === "card") {
    return isPossible ? <ToolbarButton ariaLabel={t("pageLabel")} icon={<TrashIcon />} tone="danger" onClick={remove} /> : null;
  }

  return (
    <ToolbarButton
      label={t("label")}
      icon={<TrashIcon />}
      tone="danger"
      shortcut="Del"
      description={isPossible ? t("description") : t("lastPage")}
      isDisabled={!isPossible}
      onClick={remove}
    />
  );
}
