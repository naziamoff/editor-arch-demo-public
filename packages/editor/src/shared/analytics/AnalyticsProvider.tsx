import { createContext, useContext, type ReactNode } from "react";
import type { CatalogSpec, EmitEvent, Track } from "./define-catalog";

const EmitEventContext = createContext<EmitEvent | null>(null);

interface AnalyticsProviderProps {
  /** This editor instance's sink: two editors on one page each send to their own host. */
  emitEvent: EmitEvent;
  children: ReactNode;
}

export function AnalyticsProvider({ emitEvent, children }: AnalyticsProviderProps) {
  return <EmitEventContext.Provider value={emitEvent}>{children}</EmitEventContext.Provider>;
}

/**
 * `track` of this editor instance, typed by the slice's own catalog: `useTrack(addTextEvents)` then
 * `track(EVENTS.text.added, { pageIndex, length, lineCount })`.
 */
export function useTrack<TCatalog extends CatalogSpec>(_catalog: TCatalog): Track<TCatalog> {
  const emitEvent = useContext(EmitEventContext);

  if (emitEvent === null) {
    throw new Error("AnalyticsProvider is missing");
  }

  return emitEvent;
}
