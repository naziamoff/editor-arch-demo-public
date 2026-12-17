import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useHistoryActions } from "@/entities/document/ui/use-history-actions";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { useTranslations } from "@/shared/i18n/use-translations";
import { stepHistory } from "../model/step-history";

export function HistoryButtons() {
  const canUndo = useDocumentValue((snapshot) => snapshot.canUndo);
  const canRedo = useDocumentValue((snapshot) => snapshot.canRedo);
  const { undo, redo } = useHistoryActions();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const t = useTranslations("history");

  return (
    <>
      <ToolbarButton
        ariaLabel={t("undo")}
        icon={<ArrowCounterClockwiseIcon />}
        isDisabled={!canUndo}
        onClick={() => fireAndForget(() => stepHistory({ step: undo, canStep: canUndo, notifyHostAboutEvent }, "undo"))}
      />
      <ToolbarButton
        ariaLabel={t("redo")}
        icon={<ArrowClockwiseIcon />}
        isDisabled={!canRedo}
        onClick={() => fireAndForget(() => stepHistory({ step: redo, canStep: canRedo, notifyHostAboutEvent }, "redo"))}
      />
    </>
  );
}
