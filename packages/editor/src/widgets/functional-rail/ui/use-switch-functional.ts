import { useCallback } from "react";
import { useFunctionalStore } from "@/entities/functional/ui/FunctionalStoreProvider";
import { useSelectionActions } from "@/entities/selection/ui/use-selection-actions";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import { useNotifyHostAboutEvent } from "@/shared/analytics/AnalyticsProvider";
import { EDITOR_EVENTS } from "@/shared/analytics/event-catalog";
import type { FunctionalDefinition } from "@/shared/config/functional";

/**
 * Goes to another block of tools. The active tool belongs to the block being left, so it goes back to Select, and
 * the selection is cleared; objects stay on the page.
 */
export function useSwitchFunctional() {
  const store = useFunctionalStore();
  const { deactivateTool } = useToolActions();
  const { clearSelection } = useSelectionActions();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();

  return useCallback(
    ({ id: functionalId, hint }: FunctionalDefinition) => {
      const from = store.getState().activeFunctionalId;

      if (from === functionalId) return;

      deactivateTool();
      clearSelection();
      store.getState().switchFunctional(functionalId, { hasHint: hint !== undefined });
      notifyHostAboutEvent(EDITOR_EVENTS.functional.switched, { from, to: functionalId });
    },
    [store, deactivateTool, clearSelection, notifyHostAboutEvent],
  );
}
