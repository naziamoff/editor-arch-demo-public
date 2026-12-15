import type { EventCatalogEntry } from "@editor/editor/shared/analytics/define-catalog";
import type { EventMap } from "@editor/editor/shared/analytics/event-catalog";
import type { EnabledFeatureMap } from "@editor/editor/shared/config/feature-definition";
import type { Locale } from "@editor/editor/shared/i18n/text-dictionary";

export type { FieldSpec } from "@editor/editor/shared/analytics/define-catalog";

/** One row of the catalog as data: name, when it fires, payload fields. */
export type EditorEventCatalogEntry = EventCatalogEntry;

/** Every event the editor can send: `<subject>.<event>` → payload, from the editor's one catalog. */
export type EditorEventMap = EventMap;

export type EditorEventName = keyof EditorEventMap;

/**
 * What the host does with each editor event it wants, keyed by the event name. An event without a key is not sent.
 * A misspelled or removed event, or a payload field that is gone, fails to compile in the host.
 */
export type EditorAnalytics = { [TName in EditorEventName]?: (payload: EditorEventMap[TName]) => void };

export interface EditorOptions {
  file: File;
  locale: Locale;
  features?: EnabledFeatureMap;
  analytics?: EditorAnalytics;
}

export interface EditorHandle {
  exportDocument(): Promise<File>;
  destroy(): void;
}
