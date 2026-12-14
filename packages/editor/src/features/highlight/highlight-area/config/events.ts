import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const highlightAreaEvents = defineCatalog({
  highlight: {
    areaAdded: {
      when: "ядро прийняло підсвітку прямокутної області",
      payload: { pageIndex: "number", colorIndex: "number" },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(highlightAreaEvents);

export type EventTrack = Track<typeof highlightAreaEvents>;
