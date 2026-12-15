import { editorOperationCatalog, type ReportError } from "@editor/editor/shared/error-reporting/editor-operation";
import type { Breadcrumb, EditorErrorReport } from "../contract/editor";
import { describeFailure } from "./describe-failure";

/** Enough to see what led up to a failure, small enough to send with every report. */
const BREADCRUMB_LIMIT = 10;

export interface ErrorReporter {
  reportError: ReportError;
  /** Notes an operation that succeeded, for the breadcrumbs of a later report. */
  recordSuccess(operation: Breadcrumb["operation"], facts?: Breadcrumb["facts"]): void;
  /**
   * Sends nothing from now on. For `destroy()`: an action started before it may fail after it, most likely because
   * the editor was closed under it, and the host has moved on from this instance.
   */
  stop(): void;
}

/** What every report of an instance carries besides the failure: read at the moment of the report. */
export type ReportContext = Pick<EditorErrorReport, "document">;

interface ErrorReporterOptions {
  onError(report: EditorErrorReport): void;
  /** Milliseconds since the editor was mounted, to date the breadcrumbs. */
  now(): number;
  context(): ReportContext;
}

/**
 * The one sink of an editor instance. Turns each failure into the host's report, adds the breadcrumbs, and sends
 * an error at most once: it bubbles up from the owner that reported it to `fireAndForget`, which reports it again.
 */
export function createErrorReporter({ onError, now, context }: ErrorReporterOptions): ErrorReporter {
  const reportedSet = new WeakSet<object>();
  const breadcrumbList: Breadcrumb[] = [];
  let isStopped = false;

  const record = (breadcrumb: Breadcrumb) => {
    breadcrumbList.push(breadcrumb);

    if (breadcrumbList.length > BREADCRUMB_LIMIT) breadcrumbList.shift();
  };

  return {
    reportError: (error, { operation, facts = {} }) => {
      if (isStopped) return;

      if (typeof error === "object" && error !== null) {
        if (reportedSet.has(error)) return;

        reportedSet.add(error);
      }

      const { severity, description } = editorOperationCatalog[operation];
      const failure = describeFailure(error, description);
      const breadcrumbs = [...breadcrumbList];

      record({ operation, ok: false, code: failure.code, facts, msSinceMount: now() });

      const report: EditorErrorReport = {
        ...failure,
        operation,
        severity,
        message: `${description} failed: ${failure.message}`,
        facts: { ...facts, ...failure.facts },
        breadcrumbs,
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
    stop: () => {
      isStopped = true;
    },
  };
}
