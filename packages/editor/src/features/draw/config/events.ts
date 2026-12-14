import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const drawEvents = defineCatalog({
  drawing: {
    added: {
      when: "ядро прийняло новий штрих",
      payload: { pageIndex: "number", brush: ["pen", "marker", "highlighter"] },
    },
    erased: {
      when: "ядро прийняло стирання штриха гумкою",
      payload: { pageIndex: "number" },
    },
    restyled: {
      when: "ядро прийняло зміну вигляду вибраного штриха з його панелі",
      payload: { property: ["color", "width", "opacity"] },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(drawEvents);

export type EventTrack = Track<typeof drawEvents>;
