import { expect, it } from "vitest";
import { EditorError, toErrorReport } from "./to-error-report";

const DOCUMENT_TEXT = "Contract between Alice and Bob";

it("takes severity and message from the catalog, not from the cause", () => {
  const report = toErrorReport({
    code: "change.apply-failed",
    cause: new Error(`text edit failed: text not found ("${DOCUMENT_TEXT}")`),
    context: { changeType: "edit-text" },
  });

  expect(report).toMatchObject({
    code: "change.apply-failed",
    severity: "error",
    message: "The core refused a change",
    context: { changeType: "edit-text" },
  });
  expect(report.cause).toBeInstanceOf(EditorError);
  expect(report.cause.message).toBe("The core refused a change");
});

it("keeps the stack frames of the cause but drops its message", () => {
  const cause = new Error(`text edit failed: text not found ("${DOCUMENT_TEXT}")`);
  const report = toErrorReport({ code: "change.apply-failed", cause });

  expect(report.cause.stack).not.toContain(DOCUMENT_TEXT);
  expect(report.cause.stack?.startsWith("EditorError: The core refused a change\n")).toBe(true);
  expect(report.cause.stack).toContain("to-error-report.test.ts");
});

it("reports a cause that is not an Error without a borrowed stack", () => {
  const report = toErrorReport({ code: "document.load-failed", cause: "Invalid PDF structure" });

  expect(report.severity).toBe("fatal");
  expect(report.context).toEqual({});
  expect(report.cause.stack).not.toContain("Invalid PDF structure");
});

it("carries the engine's reason, font and scripts, but not the text that failed", () => {
  const cause = Object.assign(
    new Error(`text edit failed: replacement text has no glyph in the original or the fallback font (font F1)`),
    { failure: { reason: "no-glyph", font: "F1", scripts: ["latin", "cyrillic"] } },
  );
  const report = toErrorReport({ code: "change.apply-failed", cause, context: { changeType: "edit-text" } });

  expect(report).toMatchObject({
    code: "change.apply-failed",
    reason: "no-glyph",
    message: "The core refused a change: no-glyph",
    context: { changeType: "edit-text", font: "F1", scripts: "latin,cyrillic" },
  });
  expect(report.cause.message).toBe("The core refused a change: no-glyph");
});

it("has no reason when the engine gave none", () => {
  expect(toErrorReport({ code: "change.apply-failed", cause: new Error("boom") })).not.toHaveProperty("reason");
});
