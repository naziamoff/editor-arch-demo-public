import { defineCatalog, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const signSignatureEvents = defineCatalog({
  signSignature: {
    committed: {
      when: "ядро прийняло підпис, поставлений кліком інструмента «Підпис»; source — як підпис створено в діалозі",
      payload: { pageIndex: "number", source: ["draw", "type", "upload"] },
    },
  },
});

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations above. */
export const EVENTS = toEventNames(signSignatureEvents);

export type EventTrack = Track<typeof signSignatureEvents>;
