import { textEditEvents } from "@/entities/document/config/events";
import { toEventNames, type Track } from "@/shared/analytics/define-catalog";

/** Edit text sends only the text-edit events it shares with add-text, so they live in the document entity. */
export const editTextEvents = textEditEvents;

/** `track(EVENTS.<subject>.<event>, payload)`: the names, linked to the declarations. */
export const EVENTS = toEventNames(editTextEvents);

export type EventTrack = Track<typeof editTextEvents>;
