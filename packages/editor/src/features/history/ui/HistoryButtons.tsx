import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { useHistoryActions } from "@/entities/document/ui/use-history-actions";
import { useTrack } from "@/shared/analytics/AnalyticsProvider";
import { useText } from "@/shared/i18n/use-text";
import { historyEvents } from "../config/events";
import { historyTexts } from "../config/texts";
import { stepHistory } from "../model/step-history";

export function HistoryButtons() {
  const canUndo = useDocumentValue((snapshot) => snapshot.canUndo);
  const canRedo = useDocumentValue((snapshot) => snapshot.canRedo);
  const { undo, redo } = useHistoryActions();
  const track = useTrack(historyEvents);
  const text = useText(historyTexts);

  return (
    <>
      <ToolbarButton
        ariaLabel={text("history.undo")}
        icon={<ArrowCounterClockwiseIcon />}
        isDisabled={!canUndo}
        onClick={() => void stepHistory({ step: undo, canStep: canUndo, track }, "undo")}
      />
      <ToolbarButton
        ariaLabel={text("history.redo")}
        icon={<ArrowClockwiseIcon />}
        isDisabled={!canRedo}
        onClick={() => void stepHistory({ step: redo, canStep: canRedo, track }, "redo")}
      />
    </>
  );
}
