import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const resizeObjectEvents = defineCatalog({
  object: {
    resized: {
      when: "ядро прийняло зміну розміру позначки, яку користувач потягнув за ручку рамки",
      payload: { pageIndex: "number" },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(resizeObjectEvents);

export type EventTrack = Track<typeof resizeObjectEvents>;
