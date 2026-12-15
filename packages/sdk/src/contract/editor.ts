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
 * Failures of calls the host makes itself (`exportDocument`, headless) are not reported here: the call rejects with
 * an `EditorError` that carries the same `code`, `facts` and `chain`.
 *
 * Group by `operation` + `code`; a host on Sentry:
 * `captureException(report.error, { level, tags: { operation, code }, contexts: { editor: report.facts } })`,
 * with `report.breadcrumbs` as breadcrumbs.
 */
export interface EditorErrorReport extends EditorFailure {
  /** What the user or the editor was doing, e.g. `"change.apply"`. Stable across releases. */
  operation: EditorOperation;
  /**
   * A failure takes the operation's: `fatal` the editor cannot be used, `error` one action failed and the editor
   * still works. `warning`: the action happened, worse than asked (a degradation, e.g. `font-fallback`); such a
   * report has no `cause` chain, and a host on Sentry sends it with `captureMessage` rather than as an exception.
   */
  severity: ErrorSeverity;
  /**
   * The operation and the cause, e.g. `"Applying a change to the document failed: font-unavailable"`, or for a
   * warning `"Applying a change to the document degraded: font-fallback"`.
   */
  message: string;
  /** The operation's facts (`changeType`, `pageIndex`) and those of every link of ours in `chain`. */
  facts: ErrorFacts;
  /** The last operations before this one, oldest first. */
  breadcrumbs: Breadcrumb[];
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
  /** Rejects with an `EditorError`; not reported through `onError`. */
  exportDocument(): Promise<File>;
  /** Unmounts the editor and closes the file. No report reaches `onError` after it, even from an action still running. */
  destroy(): void;
}
