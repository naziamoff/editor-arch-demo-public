import type { EventPayload } from "../define-catalog";
import type { Track } from "../event-catalog";

export interface TrackedEvent {
  name: string;
  payload: EventPayload;
}

/** A `track` for tests: a plain function that records what it got. */
export function recordTrack() {
  const eventList: TrackedEvent[] = [];
  const track: Track = (name, payload) => {
    eventList.push({ name, payload });
  };

  return { track, eventList };
}
