import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const signInitialsEvents = defineCatalog({
  signInitials: {
    committed: {
      when: "ядро прийняло ініціали, поставлені кліком інструмента «Ініціали»; allPages — чи стали вони на всі сторінки однією зміною",
      payload: { pageIndex: "number", allPages: "boolean" },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(signInitialsEvents);

export type EventTrack = Track<typeof signInitialsEvents>;
