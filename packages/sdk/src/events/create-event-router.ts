import type { EmitEvent, EventPayload } from "@editor/editor/shared/events/define-catalog";
import type { EditorEvents } from "../contract/editor";

interface RouterOptions {
  /** Every name in the catalog. A name outside it is a bug in the editor: thrown in development, logged in production. */
  knownNameList: readonly string[];
  isDev: boolean;
}

/**
 * Turns the host's handlers into the editor's event sink: an event goes to the handler under its name, or nowhere.
 * A handler that throws never breaks the editor: the error is logged and the event is lost.
 */
export function createEventRouter(events: EditorEvents | undefined, { knownNameList, isDev }: RouterOptions): EmitEvent {
  const knownNameSet = new Set(knownNameList);
  const handlerByName = (events ?? {}) as Partial<Record<string, (payload: EventPayload) => void>>;

  return (name, payload) => {
    if (!knownNameSet.has(name)) {
      const message = `Event "${name}" is not in the catalog: add it to shared/events/event-catalog.ts`;

      if (isDev) throw new Error(message);

      console.error(message);

      return;
    }

    const handle = handlerByName[name];

    if (handle === undefined) return;

    try {
      handle(payload);
    } catch (error) {
      console.error(`Host events failed on "${name}"`, error);
    }
  };
}
