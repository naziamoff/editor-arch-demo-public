import { expect, it } from "vitest";
import type { EditorErrorReport } from "../contract/editor";
import { createErrorReporter } from "./create-error-reporter";

function setup({ step = 10 } = {}) {
  const reportList: EditorErrorReport[] = [];
  let time = 0;
  const reporter = createErrorReporter({
    onError: (report) => reportList.push(report),
    now: () => (time += step),
    context: () => ({ editor: { version: "1.2.3" }, document: { byteLength: 100 } }),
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
      repeated: 0,
      editor: { version: "1.2.3" },
      document: { byteLength: 100 },
    },
  ]);
});

it("takes severity from the operation, so the same cause can be fatal or not", () => {
  const { reporter, reportList } = setup();

  reporter.reportError(engineError(), { operation: "document.load" });
  reporter.reportError(engineError(), { operation: "page.render" });

  expect(reportList.map((report) => report.severity)).toEqual(["fatal", "warning"]);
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
    context: () => ({ editor: { version: "1.2.3" }, document: { byteLength: 100 } }),
  });
  const originalConsoleError = console.error;

  console.error = () => undefined;

  try {
    expect(() => reporter.reportError(new Error("boom"), { operation: "change.apply" })).not.toThrow();
  } finally {
    console.error = originalConsoleError;
  }
});

it("sends the same operation failing for the same cause once a minute, counting the ones held back", () => {
  const { reporter, reportList } = setup({ step: 10_000 });

  // At 10 s, 20 s … 70 s: the first is sent, five are held back, the one at 70 s opens a new minute.
  for (let index = 0; index < 7; index += 1) reporter.reportError(engineError(), { operation: "change.apply" });
  reporter.reportError(engineError(), { operation: "history.undo" });

  expect(reportList.map(({ operation, repeated }) => [operation, repeated])).toEqual([
    ["change.apply", 0],
    ["change.apply", 5],
    ["history.undo", 0],
  ]);
});

it("still notes a held-back failure in the breadcrumbs", () => {
  const { reporter, reportList } = setup();

  reporter.reportError(engineError(), { operation: "change.apply" });
  reporter.reportError(engineError(), { operation: "change.apply" });
  reporter.reportError(new Error("other"), { operation: "history.undo" });

  expect(reportList).toHaveLength(2);
  expect(reportList[1]?.breadcrumbs.map(({ operation, code }) => [operation, code])).toEqual([
    ["change.apply", "no-glyph"],
    ["change.apply", "no-glyph"],
  ]);
});
