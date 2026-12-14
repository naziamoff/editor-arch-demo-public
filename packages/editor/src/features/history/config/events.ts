import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const historyEvents = defineCatalog({
  history: {
    stepped: {
      when: "ядро скасувало або повернуло останню зміну",
      payload: { direction: ["undo", "redo"] },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(historyEvents);

export type EventTrack = Track<typeof historyEvents>;
