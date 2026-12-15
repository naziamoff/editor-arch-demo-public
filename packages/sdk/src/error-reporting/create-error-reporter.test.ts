import { expect, it } from "vitest";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import type { EditorErrorReport } from "../contract/editor";
import { createErrorReporter } from "./create-error-reporter";

function setup() {
  const reportList: EditorErrorReport[] = [];
  let time = 0;
  const reporter = createErrorReporter({
    onError: (report) => reportList.push(report),
    now: () => (time += 10),
    context: () => ({ document: { byteLength: 100 } }),
  });

  return { reporter, reportList };
}

const engineError = () =>
  Object.assign(new Error("text edit failed"), { fault: { layer: "engine", code: "no-glyph", facts: { font: "F1" } } });

it("reports what failed from the operation and why from the error", () => {
  const { reporter, reportList } = setup();

  reporter.reportError(engineError(), { operation: "change.apply", facts: { changeType: "edit-text" } });

  expect(reportList).toMatchObject([
    {
      operation: "change.apply",
      severity: "error",
      code: "no-glyph",
      message: "Applying a change to the document failed: no-glyph",
      facts: { changeType: "edit-text", font: "F1" },
      document: { byteLength: 100 },
    },
  ]);
});

it("takes severity from the operation, so the same cause can be fatal or not", () => {
  const { reporter, reportList } = setup();

  reporter.reportError(engineError(), { operation: "document.load" });
  reporter.reportError(engineError(), { operation: "page.render" });

  expect(reportList.map((report) => report.severity)).toEqual(["fatal", "error"]);
});

it("sends an error once, however many owners report it on its way up", () => {
  const { reporter, reportList } = setup();
  const error = engineError();

  reporter.reportError(error, { operation: "change.apply" });
  reporter.reportError(error, { operation: "action.unhandled" });

  expect(reportList).toHaveLength(1);
  expect(reportList[0]?.operation).toBe("change.apply");
});

it("sends the operations before the failure, the failed ones included, as breadcrumbs", () => {
  const { reporter, reportList } = setup();

  reporter.recordSuccess("document.load", { pageCount: 3 });
  reporter.recordSuccess("change.apply", { changeType: "add-text" });
  reporter.reportError(new Error("first"), { operation: "history.undo" });
  reporter.reportError(new Error("second"), { operation: "change.apply", facts: { changeType: "edit-text" } });

  expect(reportList[1]?.breadcrumbs).toEqual([
    { operation: "document.load", ok: true, facts: { pageCount: 3 }, msSinceMount: 10 },
    { operation: "change.apply", ok: true, facts: { changeType: "add-text" }, msSinceMount: 20 },
    { operation: "history.undo", ok: false, code: "unexpected", facts: {}, msSinceMount: 30 },
  ]);
});

it("keeps only the last breadcrumbs", () => {
  const { reporter, reportList } = setup();

  for (let index = 0; index < 40; index += 1) reporter.recordSuccess("change.apply", { index });
  reporter.reportError(new Error("boom"), { operation: "change.apply" });

  expect(reportList[0]?.breadcrumbs).toHaveLength(10);
  expect(reportList[0]?.breadcrumbs[0]?.facts).toEqual({ index: 30 });
});

it("survives a host handler that throws", () => {
  const reporter = createErrorReporter({
    onError: () => {
      throw new Error("host bug");
    },
    now: () => 0,
    context: () => ({ document: { byteLength: 100 } }),
  });
  const originalConsoleError = console.error;

  console.error = () => undefined;

  try {
    expect(() => reporter.reportError(new Error("boom"), { operation: "change.apply" })).not.toThrow();
  } finally {
    console.error = originalConsoleError;
  }
});

it("sends every failure, the same cause again included, and notes why each failed in the breadcrumbs", () => {
  const { reporter, reportList } = setup();

  reporter.reportError(engineError(), { operation: "change.apply" });
  reporter.reportError(engineError(), { operation: "change.apply" });
  reporter.reportError(new Error("other"), { operation: "history.undo" });

  expect(reportList).toHaveLength(3);
  expect(reportList[2]?.breadcrumbs.map(({ operation, code }) => [operation, code])).toEqual([
    ["change.apply", "no-glyph"],
    ["change.apply", "no-glyph"],
  ]);
});

it("sends nothing once stopped, so an action that fails after destroy() does not reach the host", () => {
  const { reporter, reportList } = setup();

  reporter.stop();
  reporter.reportError(engineError(), { operation: "change.apply" });

  expect(reportList).toEqual([]);
});

// No engine tells of a degradation yet (`EngineDegradationCode` has no codes): the mechanism with a stand-in one.
const fontFallback = (font: string) =>
  ({
    code: "font-fallback",
    facts: { engine: "pdflib", font, fallback: "Helvetica", scripts: "latin", pageIndex: 0 },
  }) as unknown as EngineDegradation;

it("reports a degradation as a warning under the operation running, the action having happened", () => {
  const { reporter, reportList } = setup();
  const leave = reporter.enterOperation("change.apply", { changeType: "edit-text" });

  reporter.reportDegradation(fontFallback("Lato-Italic"));
  leave();

  expect(reportList).toMatchObject([
    {
      operation: "change.apply",
      severity: "warning",
      code: "font-fallback",
      message: "Applying a change to the document degraded: font-fallback",
      facts: { changeType: "edit-text", font: "Lato-Italic", fallback: "Helvetica" },
      chain: [{ origin: "ours", layer: "engine", code: "font-fallback" }],
      document: { byteLength: 100 },
    },
  ]);
  expect(reportList[0]?.error).toMatchObject({ name: "EditorError", code: "font-fallback" });
});

it("sends a degradation once per code and font, however many rebuilds hit it", () => {
  const { reporter, reportList } = setup();
  const leave = reporter.enterOperation("change.apply", {});

  reporter.reportDegradation(fontFallback("Lato-Italic"));
  reporter.reportDegradation(fontFallback("Lato-Italic"));
  reporter.reportDegradation(fontFallback("Arial"));
  leave();

  expect(reportList.map((report) => report.facts.font)).toEqual(["Lato-Italic", "Arial"]);
});

it("names the operation started last when two overlap, and none once both are done", () => {
  const { reporter, reportList } = setup();
  const leaveApply = reporter.enterOperation("change.apply", {});
  const leaveUndo = reporter.enterOperation("history.undo", {});

  reporter.reportDegradation(fontFallback("A"));
  leaveUndo();
  reporter.reportDegradation(fontFallback("B"));
  leaveApply();
  reporter.reportDegradation(fontFallback("C"));

  expect(reportList.map((report) => report.operation)).toEqual(["history.undo", "change.apply"]);
});
