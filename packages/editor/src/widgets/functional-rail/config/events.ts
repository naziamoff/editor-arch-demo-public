import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const functionalRailEvents = defineCatalog({
  functional: {
    switched: {
      when: "користувач перейшов до іншого блоку інструментів (панеллю навігації чи перемикачем на mobile)",
      payload: { from: "string", to: "string" },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(functionalRailEvents);

export type EventTrack = Track<typeof functionalRailEvents>;
