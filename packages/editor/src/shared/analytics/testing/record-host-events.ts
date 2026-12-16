import type { EventPayload } from "../define-catalog";
import type { NotifyHostAboutEvent } from "../event-catalog";

export interface HostEventRecord {
  name: string;
  payload: EventPayload;
}

/** A `notifyHostAboutEvent` for tests: a plain function that records what it got. */
export function recordHostEvents() {
  const eventList: HostEventRecord[] = [];
  const notifyHostAboutEvent: NotifyHostAboutEvent = (name, payload) => {
    eventList.push({ name, payload });
  };

  return { notifyHostAboutEvent, eventList };
}
