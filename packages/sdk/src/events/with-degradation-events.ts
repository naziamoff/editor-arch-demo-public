import type { DocumentSession } from "@editor/document/model/document-session";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@editor/editor/shared/events/event-catalog";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";

/**
 * The session whose changes tell the host what the writer did worse than asked, as events. `degradationList` is
 * where the writer puts it (`onDegraded`) while a change, undo or redo runs. A step that succeeded sends each as an
 * event; one that failed drops them, because the core rolled the change back and the page is as it was. Should two
 * steps overlap, a degradation goes with the one that settles first.
 *
 * Sent once per code and font for the instance: the same face falls back on every rebuild of its page, and once
 * says it.
 */
export function withDegradationEvents(
  session: DocumentSession,
  degradationList: EngineDegradation[],
  notifyHostAboutEvent: NotifyHostAboutEvent,
): DocumentSession {
  const sentKeySet = new Set<string>();

  const notify = (degradation: EngineDegradation) => {
    const key = `${degradation.code}|${degradation.facts.font}`;

    if (sentKeySet.has(key)) return;

    sentKeySet.add(key);

    switch (degradation.code) {
      case "font-fallback": {
        const { pageIndex, font, fallback, scripts } = degradation.facts;

        notifyHostAboutEvent(EDITOR_EVENTS.text.fontFallback, { pageIndex, font, fallback, scripts });

        return;
      }
    }
  };

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (error) {
      degradationList.length = 0;
      throw error;
    }

    for (const degradation of degradationList.splice(0)) notify(degradation);
  };

  return {
    ...session,
    applyChange: (kind, payload) => run(() => session.applyChange(kind, payload)),
    undo: () => run(() => session.undo()),
    redo: () => run(() => session.redo()),
  };
}
