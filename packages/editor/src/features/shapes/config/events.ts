import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const shapesEvents = defineCatalog({
  shape: {
    added: {
      when: "ядро прийняло нову фігуру (протягуванням чи кліком)",
      payload: { pageIndex: "number", shapeKind: ["rect", "ellipse", "line", "arrow"], isClick: "boolean" },
    },
    restyled: {
      when: "ядро прийняло зміну вигляду вибраної фігури з її панелі",
      payload: { property: ["shapeKind", "fillColor", "strokeColor", "strokeWidth", "cornerRadius"] },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(shapesEvents);

export type EventTrack = Track<typeof shapesEvents>;
