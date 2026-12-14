import { documentEvents, textEditEvents } from "@/entities/document/config/events";
import { addTextEvents } from "@/features/add-text/config/events";
import { deleteObjectEvents } from "@/features/delete-object/config/events";
import { drawEvents } from "@/features/draw/config/events";
import { highlightAreaEvents } from "@/features/highlight/highlight-area/config/events";
import { highlightTextEvents } from "@/features/highlight/highlight-text/config/events";
import { historyEvents } from "@/features/history/config/events";
import { resizeObjectEvents } from "@/features/resize-object/config/events";
import { rotateObjectEvents } from "@/features/rotate-object/config/events";
import { shapesEvents } from "@/features/shapes/config/events";
import { signDateEvents } from "@/features/sign-date/config/events";
import { signInitialsEvents } from "@/features/sign-initials/config/events";
import { signSignatureEvents } from "@/features/sign-signature/config/events";
import { mergeCatalogs, toEventNames, type EventMapOf, type Track } from "@/shared/analytics/define-catalog";
import { functionalRailEvents } from "@/widgets/functional-rail/config/events";

/**
 * Every event the editor can send: each slice's `config/events.ts`, merged. This is the contract with the host:
 * names here are what the host keys its handlers with, so they describe what the user did, not which feature or
 * widget did it. To add an event: declare it in the slice that sends it, then `track(EVENTS.<subject>.<event>, …)`
 * there; a new slice's catalog also goes in this list (`event-catalog.test.ts` finds one that is missing).
 */
export const eventCatalog = mergeCatalogs([
  documentEvents,
  addTextEvents,
  textEditEvents,
  highlightTextEvents,
  highlightAreaEvents,
  shapesEvents,
  drawEvents,
  deleteObjectEvents,
  resizeObjectEvents,
  rotateObjectEvents,
  functionalRailEvents,
  signDateEvents,
  signSignatureEvents,
  signInitialsEvents,
  historyEvents,
]);

/** Full event name → payload, for every event in the catalog. */
export type EventMap = EventMapOf<typeof eventCatalog>;

export type EventName = keyof EventMap;

/**
 * Every event name, in the catalog's shape: `EDITOR_EVENTS.text.added === "text.added"`. The host keys its handlers
 * with them (the sdk re-exports this object); a slice names its own events with its `EVENTS`.
 */
export const EDITOR_EVENTS = toEventNames(eventCatalog);

/** Sends any event of the catalog: what the sdk gives the editor. */
export type EditorTrack = Track<typeof eventCatalog>;
