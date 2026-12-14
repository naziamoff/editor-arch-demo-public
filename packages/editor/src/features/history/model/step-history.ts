import { EVENTS, type EventTrack } from "../config/events";


export type HistoryDirection = "undo" | "redo";

interface StepHistoryDeps {
  step(): Promise<void>;
  /** The core does nothing on an empty history, so there is no step to report either. */
  canStep: boolean;
  track: EventTrack;
}

/** Undoes or redoes one change; the event goes out only once the core has done it. */
export async function stepHistory({ step, canStep, track }: StepHistoryDeps, direction: HistoryDirection) {
  if (!canStep) return;

  await step();
  track(EVENTS.history.stepped, { direction });
}
