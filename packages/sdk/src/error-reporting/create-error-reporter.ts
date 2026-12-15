import { editorOperationCatalog, type ReportError } from "@editor/editor/shared/error-reporting/editor-operation";
import type { Breadcrumb, EditorErrorReport } from "../contract/editor";
import { describeFailure } from "./describe-failure";

/** Enough to see what led up to a failure, small enough to send with every report. */
const BREADCRUMB_LIMIT = 10;
/** One report of the same operation and cause per this long; the rest are counted into the next one's `repeated`. */
const REPEAT_WINDOW_MS = 60_000;

export interface ErrorReporter {
  reportError: ReportError;
  /** Notes an operation that succeeded, for the breadcrumbs of a later report. */
  recordSuccess(operation: Breadcrumb["operation"], facts?: Breadcrumb["facts"]): void;
}

/** What every report of an instance carries besides the failure: read at the moment of the report. */
export type ReportContext = Pick<EditorErrorReport, "editor" | "document">;

interface ErrorReporterOptions {
  onError(report: EditorErrorReport): void;
  /** Milliseconds since the editor was mounted, to date the breadcrumbs. */
  now(): number;
  context(): ReportContext;
}

/**
 * The one sink of an editor instance. Turns each failure into the host's report, adds the breadcrumbs, and sends
 * an error at most once: it bubbles up from the owner that reported it to `runAction`, which reports it again.
 * The same operation failing for the same cause is sent once a minute, with a count of the ones held back.
 */
export function createErrorReporter({ onError, now, context }: ErrorReporterOptions): ErrorReporter {
  const reportedSet = new WeakSet<object>();
  const breadcrumbList: Breadcrumb[] = [];
  const lastSentByKey = new Map<string, { sentAt: number; heldBack: number }>();

  const record = (breadcrumb: Breadcrumb) => {
    breadcrumbList.push(breadcrumb);

    if (breadcrumbList.length > BREADCRUMB_LIMIT) breadcrumbList.shift();
  };

  return {
    reportError: (error, { operation, facts = {} }) => {
      if (typeof error === "object" && error !== null) {
        if (reportedSet.has(error)) return;

        reportedSet.add(error);
      }

      const { severity, description } = editorOperationCatalog[operation];
      const failure = describeFailure(error, description);
      const breadcrumbs = [...breadcrumbList];
      const time = now();
      const key = `${operation}|${failure.code}`;
      const lastSent = lastSentByKey.get(key);

      record({ operation, ok: false, code: failure.code, facts, msSinceMount: time });

      if (lastSent !== undefined && time - lastSent.sentAt < REPEAT_WINDOW_MS) {
        lastSent.heldBack += 1;

        return;
      }

      lastSentByKey.set(key, { sentAt: time, heldBack: 0 });

      const report: EditorErrorReport = {
        ...failure,
        operation,
        severity,
        message: `${description} failed: ${failure.message}`,
        facts: { ...facts, ...failure.facts },
        breadcrumbs,
        repeated: lastSent?.heldBack ?? 0,
        ...context(),
      };

      try {
        onError(report);
      } catch (hostError) {
        // The host's own handler failed: it is the host's bug, and must not turn into another editor failure.
        console.error("Host onError failed", hostError);
      }
    },
    recordSuccess: (operation, facts = {}) => record({ operation, ok: true, facts, msSinceMount: now() }),
  };
}
