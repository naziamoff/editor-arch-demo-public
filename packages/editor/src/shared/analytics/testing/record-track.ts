import type { EmitEvent, EventPayload } from "../define-catalog";

export interface TrackedEvent {
  name: string;
  payload: EventPayload;
}

/** A `track` for tests: a plain function that records what it got. It fits any slice's `EventTrack`. */
export function recordTrack() {
  const eventList: TrackedEvent[] = [];
  const track: EmitEvent = (name, payload) => {
    eventList.push({ name, payload });
  };

  return { track, eventList };
}
