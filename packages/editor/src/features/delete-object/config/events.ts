import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const deleteObjectEvents = defineCatalog({
  object: {
    deleted: {
      when: "ядро прийняло видалення об'єкта (кнопкою чи клавішею)",
      payload: { pageIndex: "number" },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(deleteObjectEvents);

export type EventTrack = Track<typeof deleteObjectEvents>;
