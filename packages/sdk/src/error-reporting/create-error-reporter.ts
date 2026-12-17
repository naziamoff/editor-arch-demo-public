import type { SafeFacts } from "@editor/engine-contract/fault";
import {
  editorOperationCatalog,
  type Degradation,
  type EditorOperation,
  type ErrorSeverity,
  type ReportError,
  type ReportWarning,
} from "@editor/editor/shared/error-reporting/editor-operation";
import type { Breadcrumb, EditorErrorReport } from "../contract/editor";
import type { EditorFaultCode } from "../contract/failure";
import { describeFailure } from "./describe-failure";

/** Enough to see what led up to a failure, small enough to send with every report. */
const BREADCRUMB_LIMIT = 10;

export interface ErrorReporter {
  reportError: ReportError;
  /**
   * Reports something an operation that succeeded did worse than asked, as a `warning`. Called once the operation is
   * known to have succeeded: a degradation of a change that was then rolled back did not happen. Sent once per
   * degradation for the instance (see `IDENTITY_FACT_BY_CODE`): the same face falls back on every rebuild of the
   * page, the same text fails on every render, and once says it.
   */
  reportWarning: ReportWarning;
  /** Notes an operation that succeeded, for the breadcrumbs of a later report. */
  recordSuccess(operation: Breadcrumb["operation"], facts?: Breadcrumb["facts"]): void;
  /**
   * Sends nothing from now on. For `destroy()`: an action started before it may fail after it, most likely because
   * the editor was closed under it, and the host has moved on from this instance.
   */
  stop(): void;
}

/** The fact that tells one degradation of a code from another: what a warning is sent once for. */
const IDENTITY_FACT_BY_CODE: Record<Degradation["code"], string> = {
  "font-fallback": "font",
  "message-unformattable": "key",
};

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
  const sentWarningSet = new Set<string>();

  const record = (breadcrumb: Breadcrumb) => {
    breadcrumbList.push(breadcrumb);

    if (breadcrumbList.length > BREADCRUMB_LIMIT) breadcrumbList.shift();
  };

  /** Builds the report of `source` and hands it to the host; returns the root code, for the breadcrumb. */
  const send = (source: unknown, operation: EditorOperation, severity: ErrorSeverity, facts: SafeFacts): EditorFaultCode => {
    const error = describeFailure(source, `${operation} ${severity === "warning" ? "degraded" : "failed"}`);
    const report: EditorErrorReport = {
      operation,
      severity,
      code: error.code,
      facts: { ...facts, ...error.facts },
      breadcrumbs: [...breadcrumbList],
      ...context(),
      error,
    };

    try {
      onError(report);
    } catch (hostError) {
      // The host's own handler failed: it is the host's bug, and must not turn into another editor failure.
      console.error("Host onError failed", hostError);
    }

    return error.code;
  };

  return {
    reportError: (error, { operation, facts = {} }) => {
      if (isStopped) return;

      if (typeof error === "object" && error !== null) {
        if (reportedSet.has(error)) return;

        reportedSet.add(error);
      }

      const code = send(error, operation, editorOperationCatalog[operation], facts);

      record({ operation, ok: false, code, facts, msSinceMount: now() });
    },
    reportWarning: (degradation, { operation, facts = {} }) => {
      const key = `${degradation.code}|${String(degradation.facts[IDENTITY_FACT_BY_CODE[degradation.code]] ?? "")}`;

      if (isStopped || sentWarningSet.has(key)) return;

      sentWarningSet.add(key);

      // Nothing was thrown: the degradation reads as a chain of one link, of the layer that saw it.
      send({ fault: degradation }, operation, "warning", facts);
    },
    recordSuccess: (operation, facts = {}) => record({ operation, ok: true, facts, msSinceMount: now() }),
    stop: () => {
      isStopped = true;
    },
  };
}
