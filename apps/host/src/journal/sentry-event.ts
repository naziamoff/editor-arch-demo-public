import type { EditorError, EditorErrorReport } from "@editor/sdk/editor";

/**
 * The part of a Sentry event the host would fill from an editor failure, as the demo shows it on a card. It mirrors
 * what `Sentry.captureException(report.error, { level, tags, contexts })` plus `addBreadcrumb` send; Sentry itself
 * reads the exceptions from `report.error.cause`, here they are listed from `chain` in the same order.
 */
export interface SentryEventPreview {
  level: EditorErrorReport["severity"];
  title: string;
  tags: Record<string, string>;
  contexts: { editor: Record<string, unknown>; document?: Record<string, unknown> };
  exception: { values: { type: string; value: string; mechanism: string; data?: Record<string, unknown> }[] };
  breadcrumbs: { category: string; message: string; level: "info" | "error"; data: Record<string, unknown> }[];
}

function exceptionsOf(failure: EditorError): SentryEventPreview["exception"] {
  return {
    values: failure.chain.map((frame) =>
      frame.origin === "ours"
        ? { type: `${frame.layer}/${frame.code}`, value: frame.code, mechanism: "editor", data: frame.facts }
        : { type: frame.code, value: frame.message, mechanism: "foreign" },
    ),
  };
}

/** An event from a report the editor sent through `onError`. */
export function sentryEventOfReport(report: EditorErrorReport): SentryEventPreview {
  return {
    level: report.severity,
    title: report.error.message,
    tags: { operation: report.operation, code: report.code },
    contexts: { editor: report.facts, document: report.document },
    exception: exceptionsOf(report.error),
    breadcrumbs: report.breadcrumbs.map(({ operation, ok, code, facts, msSinceMount }) => ({
      category: "editor",
      message: code === undefined ? operation : `${operation} → ${code}`,
      level: ok ? "info" : "error",
      data: { ...facts, msSinceMount },
    })),
  };
}

/** An event from the EditorError a call the host made itself rejected with (export, headless). */
export function sentryEventOfFailure(operation: string, failure: EditorError): SentryEventPreview {
  return {
    level: "error",
    title: `${operation} failed: ${failure.message}`,
    tags: { operation, code: failure.code },
    contexts: { editor: failure.facts },
    exception: exceptionsOf(failure),
    breadcrumbs: [],
  };
}
