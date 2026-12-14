import { textEditEvents } from "@/entities/document/config/events";
import { defineCatalog, mergeCatalogs, toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Events this slice sends: its part of the editor's catalog, which the app merges and the sdk hands to the host. */
export const addTextEvents = defineCatalog({
  text: {
    added: {
      when: "користувач завершив новий текст, і ядро прийняло зміну",
      payload: { pageIndex: "number", length: "number", lineCount: "number" },
    },
    draftCancelled: {
      when: "користувач закрив чернетку нового тексту клавішею Escape",
      payload: { pageIndex: "number", hadText: "boolean" },
    },
  },
});

/** What add-text sends: its own events, and the text-edit events it shares with edit-text for its own text. */
export const addTextTrackedEvents = mergeCatalogs([addTextEvents, textEditEvents]);

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations. */
export const EVENTS = toEventNames(addTextTrackedEvents);

export type EventTrack = Track<typeof addTextTrackedEvents>;
