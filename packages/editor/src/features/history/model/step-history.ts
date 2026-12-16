import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/analytics/event-catalog";

export type HistoryDirection = "undo" | "redo";

interface StepHistoryDeps {
  step(): Promise<void>;
  /** The core does nothing on an empty history, so there is no step to report either. */
  canStep: boolean;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** Undoes or redoes one change; the event goes out only once the core has done it. */
export async function stepHistory(
  { step, canStep, notifyHostAboutEvent }: StepHistoryDeps,
  direction: HistoryDirection,
) {
  if (!canStep) return;

  await step();
  notifyHostAboutEvent(EDITOR_EVENTS.history.stepped, { direction });
}
