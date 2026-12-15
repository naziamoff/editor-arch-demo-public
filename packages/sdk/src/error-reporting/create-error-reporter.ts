import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import {
  editorOperationCatalog,
  type EditorOperation,
  type ErrorFacts,
  type ReportError,
} from "@editor/editor/shared/error-reporting/editor-operation";
import type { Breadcrumb, EditorErrorReport } from "../contract/editor";
import type { CauseFrame } from "../contract/failure";
import { describeFailure, EditorError } from "./describe-failure";

/** Enough to see what led up to a failure, small enough to send with every report. */
const BREADCRUMB_LIMIT = 10;

export interface ErrorReporter {
  reportError: ReportError;
  /** Notes an operation that succeeded, for the breadcrumbs of a later report. */
  recordSuccess(operation: Breadcrumb["operation"], facts?: Breadcrumb["facts"]): void;
  /**
   * Marks `operation` as running until the returned function is called: a degradation told meanwhile is reported
   * under it. Operations may overlap; the one started last is taken.
   */
  enterOperation(operation: EditorOperation, facts: ErrorFacts): () => void;
  /**
   * Reports something done worse than asked as a `warning`, under the running operation. Sent once per code and
   * font for the instance: the same face falls back on every rebuild of the page, and once says it.
   */
  reportDegradation(degradation: EngineDegradation): void;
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
  const runningList: { operation: EditorOperation; facts: ErrorFacts }[] = [];
  const sentDegradationSet = new Set<string>();

  const record = (breadcrumb: Breadcrumb) => {
    breadcrumbList.push(breadcrumb);

    if (breadcrumbList.length > BREADCRUMB_LIMIT) breadcrumbList.shift();
  };

  const send = (report: EditorErrorReport) => {
    try {
      onError(report);
    } catch (hostError) {
      // The host's own handler failed: it is the host's bug, and must not turn into another editor failure.
      console.error("Host onError failed", hostError);
    }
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

      send(report);
    },
    enterOperation: (operation, facts) => {
      const running = { operation, facts };

      runningList.push(running);

      return () => {
        const index = runningList.lastIndexOf(running);

        if (index >= 0) runningList.splice(index, 1);
      };
    },
    reportDegradation: ({ code, facts }) => {
      // Every rebuild runs inside an operation the session wraps; outside one there is nothing to name it by.
      const running = runningList.at(-1);

      if (isStopped || running === undefined) return;

      const key = `${code}|${String(facts.font ?? "")}`;

      if (sentDegradationSet.has(key)) return;

      sentDegradationSet.add(key);

      const { operation } = running;
      const { description } = editorOperationCatalog[operation];
      const chain: CauseFrame[] = [{ origin: "ours", layer: "engine", code, facts }];
      const message = `${description} degraded: ${code}`;
      const error = new EditorError(message, { code, facts, chain });

      // Nothing was thrown: no frames to show, only what happened.
      error.stack = `${error.name}: ${error.message}`;

      send({
        code,
        message,
        facts: { ...running.facts, ...facts },
        chain,
        error,
        operation,
        severity: "warning",
        breadcrumbs: [...breadcrumbList],
        ...context(),
      });
    },
    recordSuccess: (operation, facts = {}) => record({ operation, ok: true, facts, msSinceMount: now() }),
    stop: () => {
      isStopped = true;
    },
  };
}
