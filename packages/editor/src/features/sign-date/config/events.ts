import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const signDateEvents = defineCatalog({
  signDate: {
    committed: {
      when: "ядро прийняло дату, поставлену кліком інструмента «Дата»",
      payload: { pageIndex: "number", format: ["dd.MM.yyyy", "d MMMM yyyy", "yyyy-MM-dd"] },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(signDateEvents);

export type EventTrack = Track<typeof signDateEvents>;
