import type { EventCatalogEntry } from "@editor/editor/shared/events/define-catalog";
import type { EventMap } from "@editor/editor/shared/events/event-catalog";
import type { EnabledFeatureMap } from "@editor/editor/shared/config/feature-definition";
import type { EditorOperation, ErrorSeverity } from "@editor/editor/shared/error-reporting/editor-operation";
import type { SafeFacts } from "@editor/engine-contract/fault";
import type { EditorLocale } from "@editor/editor/shared/i18n/locales";
import type { EditorError } from "../error-reporting/describe-failure";
import type { EditorFaultCode } from "./failure";

export type { FieldSpec } from "@editor/editor/shared/events/define-catalog";
export type { EditorOperation, ErrorSeverity } from "@editor/editor/shared/error-reporting/editor-operation";
export type { EditorLocale } from "@editor/editor/shared/i18n/locales";
export type * from "./failure";

/** One row of the catalog as data: name, when it fires, payload fields. */
export type EditorEventCatalogEntry = EventCatalogEntry;

/** Every event the editor can send: `<subject>.<event>` → payload, from the editor's one catalog. */
export type EditorEventMap = EventMap;

export type EditorEventName = keyof EditorEventMap;

/** What the host does with one editor event. */
export type EditorEventListener<TName extends EditorEventName> = (payload: EditorEventMap[TName]) => void;

/**
 * The editor instance's events, on the instance itself: the host subscribes to the ones it wants, where and when it wants,
 * `editor.eventsChannel.on(EDITOR_EVENTS.text.added, (payload) => …)`. A misspelled or removed event, or a payload field
 * that is gone, fails to compile in the host.
 */
export interface EventsChannel {
  /**
   * Calls `listener` on every `name` event from now on; returns the function that unsubscribes it. Any number of
   * listeners per event; one that throws breaks neither the editor nor the others. The editor sends nothing during
   * `mountEditor` itself: subscribe right after it and `document.opened` is not missed. `destroy` drops every
   * listener.
   */
  on<TName extends EditorEventName>(name: TName, listener: EditorEventListener<TName>): () => void;
}

/** One operation the editor did before a failure; the failed one ends the list of the next report. */
export interface Breadcrumb {
  operation: EditorOperation;
  ok: boolean;
  /** Why it failed, on a failed one. */
  code?: EditorFaultCode;
  facts: SafeFacts;
  msSinceMount: number;
}

/**
 * A failure the editor caught: the user's action did not happen, or the editor could not start. Or, as a `warning`,
 * an action that happened worse than asked. Says what (`operation`) and why (`code`, `error.chain`), never with text
 * from the document except in foreign links of `error.chain`.
 * Failures of calls the host makes itself (`exportDocument`, headless) are not reported here: the call rejects with
 * an `EditorError` that carries the same `code`, `facts` and `chain`.
 *
 * Group by `operation` + `code`; a host on Sentry:
 * `captureException(report.error, { level, tags: { operation, code }, contexts: { editor: report.facts } })`,
 * with `report.breadcrumbs` as breadcrumbs.
 */
export interface EditorErrorReport {
  /** What the user or the editor was doing, e.g. `"change.submit"`. Stable across releases. */
  operation: EditorOperation;
  /**
   * A failure takes the operation's: `fatal` the editor cannot be used, `error` one action failed and the editor
   * still works. `warning`: the action happened, worse than asked (a degradation, e.g. `font-fallback`).
   */
  severity: ErrorSeverity;
  /** Why: the root cause, the same as `error.code`. */
  code: EditorFaultCode;
  /** The operation's facts (`changeType`, `pageIndex`) and those of every link of ours in `error.chain`. */
  facts: SafeFacts;
  /** The last operations before this one, oldest first. */
  breadcrumbs: Breadcrumb[];
  /** The open file: its size, and its page count once it has opened. */
  document: { byteLength: number; pageCount?: number };
  /**
   * For the host's monitoring, `captureException(report.error)`. Its message reads
   * `"change.submit failed: font-unavailable"` (`"… degraded: …"` for a warning); `chain` is the cause chain as data,
   * and `cause` the same chain as errors, each with its original stack.
   */
  error: EditorError;
}

export interface EditorOptions {
  file: File;
  /** One of `EDITOR_LOCALE_LIST`. Texts not translated yet show in English. */
  locale: EditorLocale;
  features?: EnabledFeatureMap;
  /** Required: an editor that fails must not fail unnoticed. Called from the moment `mountEditor` is called. */
  onError(report: EditorErrorReport): void;
}

export interface EditorInstance {
  /** The editor's events: subscribe with `eventsChannel.on`. */
  eventsChannel: EventsChannel;
  /**
   * The file with everything the user did before this call. Rejects with an `EditorError`; not reported through
   * `onError`. `destroy()` cuts off an export that still waits for a change being saved, and none starts after it:
   * both reject with `session-closed`.
   */
  exportDocument(): Promise<File>;
  /**
   * Unmounts the editor and closes the file. No report reaches `onError` and no event reaches a listener after it,
   * even from an action still running.
   */
  destroy(): void;
}
