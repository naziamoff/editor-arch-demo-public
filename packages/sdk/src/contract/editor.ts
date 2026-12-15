import type { EventCatalogEntry } from "@editor/editor/shared/analytics/define-catalog";
import type { EventMap } from "@editor/editor/shared/analytics/event-catalog";
import type { EnabledFeatureMap } from "@editor/editor/shared/config/feature-definition";
import type {
  EditorOperation,
  ErrorFacts,
  ErrorSeverity,
} from "@editor/editor/shared/error-reporting/editor-operation";
import type { Locale } from "@editor/editor/shared/i18n/text-dictionary";
import type { EditorFailure, EditorFaultCode } from "./failure";

export type { FieldSpec } from "@editor/editor/shared/analytics/define-catalog";
export type {
  EditorOperation,
  ErrorFacts,
  ErrorSeverity,
} from "@editor/editor/shared/error-reporting/editor-operation";
export type * from "./failure";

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

/** One operation the editor did before a failure; the failed one ends the list of the next report. */
export interface Breadcrumb {
  operation: EditorOperation;
  ok: boolean;
  /** Why it failed, on a failed one. */
  code?: EditorFaultCode;
  facts: ErrorFacts;
  msSinceMount: number;
}

/**
 * A failure the editor caught: the user's action did not happen, or the editor could not start. Says what failed
 * (`operation`) and why (`code`, `chain`), never with text from the document except in foreign links of `chain`.
 * Failures of calls the host makes itself (`exportDocument`, headless) reject that call instead; `describeFailure`
 * turns their error into the same `EditorFailure`.
 *
 * Group by `operation` + `code`; a host on Sentry:
 * `captureException(report.error, { level, tags: { operation, code }, contexts: { editor: report.facts } })`,
 * with `report.breadcrumbs` as breadcrumbs.
 */
export interface EditorErrorReport extends EditorFailure {
  /** What the user or the editor was doing, e.g. `"change.apply"`. Stable across releases. */
  operation: EditorOperation;
  /** Set by the operation: `fatal` the editor cannot be used, `error` one action failed, `warning` it looks wrong. */
  severity: ErrorSeverity;
  /** The operation and the cause, e.g. `"Applying a change to the document failed: font-unavailable"`. */
  message: string;
  /** The operation's facts (`changeType`, `pageIndex`) and those of every link of ours in `chain`. */
  facts: ErrorFacts;
  /** The last operations before this one, oldest first. */
  breadcrumbs: Breadcrumb[];
  /**
   * How many reports of the same `operation` + `code` were held back since the last one sent: the editor sends
   * one a minute of each, so a cause that fails every keystroke does not flood the host's monitoring.
   */
  repeated: number;
  /** Which build of the editor sent it. */
  editor: { version: string };
  /** The open file: its size, and its page count once it has opened. */
  document: { byteLength: number; pageCount?: number };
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
