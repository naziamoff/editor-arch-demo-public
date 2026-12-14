import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const highlightTextEvents = defineCatalog({
  highlight: {
    textAdded: {
      when: "ядро прийняло підсвітку виділеного тексту",
      payload: { pageIndex: "number", colorIndex: "number", lineCount: "number" },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(highlightTextEvents);

export type EventTrack = Track<typeof highlightTextEvents>;
