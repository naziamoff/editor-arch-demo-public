import type { EventCatalogEntry } from "@editor/editor/shared/analytics/define-catalog";
import type { EventMap } from "@editor/editor/shared/analytics/event-catalog";
import type { EnabledFeatureMap } from "@editor/editor/shared/config/feature-definition";
import type { EngineFailureReason } from "@editor/engine-contract/engine-failure";
import type { EditorErrorCode, ErrorContext, ErrorSeverity } from "@editor/editor/shared/error-reporting/editor-error";
import type { Locale } from "@editor/editor/shared/i18n/text-dictionary";

export type { FieldSpec } from "@editor/editor/shared/analytics/define-catalog";
export type { EditorErrorCode, ErrorContext, ErrorSeverity } from "@editor/editor/shared/error-reporting/editor-error";
export type { EngineFailureReason } from "@editor/engine-contract/engine-failure";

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

/**
 * A failure the editor caught: the user's action did not happen or the editor could not start.
 * Failures of calls the host makes itself (`exportDocument`, headless) reject that call instead.
 */
export interface EditorErrorReport {
  /** Stable across releases: group and alert by it. */
  code: EditorErrorCode;
  /** `fatal`: the editor cannot be used; `error`: one action failed; `warning`: the editor works, something looks wrong. */
  severity: ErrorSeverity;
  /** Why, when the engine said so: `"no-glyph"`, `"invalid-pdf"`… Absent when the cause is unknown. */
  reason?: EngineFailureReason;
  /** The editor's own words for the code and reason, never text from the document. */
  message: string;
  /**
   * Numbers, flags and the editor's own identifiers, e.g. `{ changeType: "edit-text", font: "Helvetica",
   * scripts: "latin,cyrillic" }`: `font` and `scripts` come from the engine along with `reason`.
   */
  context: ErrorContext;
  /** The original stack under the editor's message, for the host's monitoring: `captureException(report.cause)`. */
  cause: Error;
}

export interface EditorOptions {
  file: File;
  locale: Locale;
  features?: EnabledFeatureMap;
  analytics?: EditorAnalytics;
  /** Required: an editor that fails must not fail unnoticed. Called from the moment `mountEditor` is called. */
  onError(report: EditorErrorReport): void;
}

export interface EditorHandle {
  exportDocument(): Promise<File>;
  destroy(): void;
}
