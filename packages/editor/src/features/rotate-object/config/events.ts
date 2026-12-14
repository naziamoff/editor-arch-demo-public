import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const rotateObjectEvents = defineCatalog({
  object: {
    rotated: {
      when: "ядро прийняло поворот позначки ручкою над рамкою; rotation — новий кут у градусах за годинниковою стрілкою, 0–359",
      payload: { pageIndex: "number", rotation: "number" },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(rotateObjectEvents);

export type EventTrack = Track<typeof rotateObjectEvents>;
