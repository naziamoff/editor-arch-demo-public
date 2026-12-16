import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useHistoryActions } from "@/entities/document/ui/use-history-actions";
import { useNotifyHostAboutEvent } from "@/shared/analytics/AnalyticsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { useText } from "@/shared/i18n/use-text";
import { stepHistory } from "../model/step-history";

export function HistoryButtons() {
  const canUndo = useDocumentValue((snapshot) => snapshot.canUndo);
  const canRedo = useDocumentValue((snapshot) => snapshot.canRedo);
  const { undo, redo } = useHistoryActions();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const text = useText();

  return (
    <>
      <ToolbarButton
        ariaLabel={text("history.undo")}
        icon={<ArrowCounterClockwiseIcon />}
        isDisabled={!canUndo}
        onClick={() => fireAndForget(() => stepHistory({ step: undo, canStep: canUndo, notifyHostAboutEvent }, "undo"))}
      />
      <ToolbarButton
        ariaLabel={text("history.redo")}
        icon={<ArrowClockwiseIcon />}
        isDisabled={!canRedo}
        onClick={() => fireAndForget(() => stepHistory({ step: redo, canStep: canRedo, notifyHostAboutEvent }, "redo"))}
      />
    </>
  );
}
