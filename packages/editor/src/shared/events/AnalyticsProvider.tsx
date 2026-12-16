import { createContext, useContext, type ReactNode } from "react";
import type { NotifyHostAboutEvent } from "./event-catalog";

const NotifyHostAboutEventContext = createContext<NotifyHostAboutEvent | null>(null);

interface AnalyticsProviderProps {
  /** This editor instance's sink: two editors on one page each send to their own host. */
  notifyHostAboutEvent: NotifyHostAboutEvent;
  children: ReactNode;
}

export function AnalyticsProvider({ notifyHostAboutEvent, children }: AnalyticsProviderProps) {
  return (
    <NotifyHostAboutEventContext.Provider value={notifyHostAboutEvent}>{children}</NotifyHostAboutEventContext.Provider>
  );
}

/** `notifyHostAboutEvent` of this editor instance: `notifyHostAboutEvent(EDITOR_EVENTS.text.added, { pageIndex, length, lineCount })`. */
export function useNotifyHostAboutEvent(): NotifyHostAboutEvent {
  const notifyHostAboutEvent = useContext(NotifyHostAboutEventContext);

  if (notifyHostAboutEvent === null) {
    throw new Error("AnalyticsProvider is missing");
  }

  return notifyHostAboutEvent;
}
