import type { EmitEvent, EventPayload } from "@editor/editor/shared/analytics/define-catalog";
import type { EventsChannel } from "../contract/editor";

interface ChannelOptions {
  /** Every name in the catalog. A name outside it is a bug in the editor: thrown in development, logged in production. */
  knownNameList: readonly string[];
  isDev: boolean;
}

interface OwnedEventsChannel {
  /** The editor's event sink: an event goes to every listener subscribed to its name, or nowhere. */
  emit: EmitEvent;
  /** What the host gets on the editor instance. */
  events: EventsChannel;
  /** Drops every listener and stops delivering: nothing reaches the host after the editor is destroyed. */
  close(): void;
}

type Listener = (payload: EventPayload) => void;

/**
 * One editor instance's events. The host subscribes on the editor instance whenever and wherever it wants, as many listeners
 * per event as it likes. A listener that throws never breaks the editor or the other listeners: the error is logged
 * and that listener misses the event.
 */
export function createEventsChannel({ knownNameList, isDev }: ChannelOptions): OwnedEventsChannel {
  const knownNameSet = new Set(knownNameList);
  const listenerSetByName = new Map<string, Set<Listener>>();
  let isClosed = false;

  const emit: EmitEvent = (name, payload) => {
    if (!knownNameSet.has(name)) {
      const message = `Event "${name}" is not in the catalog: add it to shared/analytics/event-catalog.ts`;

      if (isDev) throw new Error(message);

      console.error(message);

      return;
    }

    if (isClosed) return;

    // A copy: a listener that unsubscribes itself or another one must not change who gets this event.
    for (const listener of [...(listenerSetByName.get(name) ?? [])]) {
      try {
        listener(payload);
      } catch (error) {
        console.error(`Host listener failed on "${name}"`, error);
      }
    }
  };

  const on = (name: string, listener: Listener): (() => void) => {
    if (isClosed) return () => undefined;

    let listenerSet = listenerSetByName.get(name);

    if (listenerSet === undefined) {
      listenerSet = new Set();
      listenerSetByName.set(name, listenerSet);
    }

    // Wrapped, so the same function subscribed twice is two subscriptions, each removed by its own unsubscribe.
    const entry: Listener = (payload) => listener(payload);

    listenerSet.add(entry);

    return () => {
      listenerSet.delete(entry);
    };
  };

  return {
    emit,
    events: { on: on as EventsChannel["on"] },
    close: () => {
      isClosed = true;
      listenerSetByName.clear();
    },
  };
}
