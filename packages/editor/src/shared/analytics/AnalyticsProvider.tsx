import { createContext, useContext, type ReactNode } from "react";
import type { Track } from "./event-catalog";

const TrackContext = createContext<Track | null>(null);

interface AnalyticsProviderProps {
  /** This editor instance's tracker: two editors on one page each send to their own host. */
  track: Track;
  children: ReactNode;
}

export function AnalyticsProvider({ track, children }: AnalyticsProviderProps) {
  return <TrackContext.Provider value={track}>{children}</TrackContext.Provider>;
}

/** `track` of this editor instance: `track(EDITOR_EVENTS.text.added, { pageIndex, length, lineCount })`. */
export function useTrack(): Track {
  const track = useContext(TrackContext);

  if (track === null) {
    throw new Error("AnalyticsProvider is missing");
  }

  return track;
}
