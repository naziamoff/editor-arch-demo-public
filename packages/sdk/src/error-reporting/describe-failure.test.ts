import { expect, it } from "vitest";
import { describeFailure, EditorError, toEditorError } from "./describe-failure";

const DOCUMENT_TEXT = "Contract between Alice and Bob";

function ours(layer: string, code: string, facts: Record<string, string | number | boolean>, message: string, cause?: unknown) {
  return Object.assign(new Error(message, cause === undefined ? undefined : { cause }), { fault: { layer, code, facts } });
}

it("names the deepest error of ours as the cause and keeps every link down to the foreign root", () => {
  const fetchError = new TypeError("Failed to fetch");
  const engineError = ours("engine", "font-unavailable", { font: "arimo.ttf" }, "font arimo.ttf could not be loaded", fetchError);
  const documentError = ours("document", "page-rebuild-failed", { pageIndex: 2 }, "the writer could not rebuild page-3", engineError);

  const failure = describeFailure(documentError);

  expect(failure.code).toBe("font-unavailable");
  expect(failure.message).toBe("font-unavailable");
  expect(failure.facts).toEqual({ pageIndex: 2, font: "arimo.ttf" });
  expect(failure.chain).toEqual([
    { origin: "ours", layer: "document", code: "page-rebuild-failed", facts: { pageIndex: 2 } },
    { origin: "ours", layer: "engine", code: "font-unavailable", facts: { font: "arimo.ttf" } },
    { origin: "foreign", code: "TypeError", message: "Failed to fetch" },
  ]);
});

it("sends no message of ours, which may quote the document, only the code and facts", () => {
  const error = ours("engine", "text-not-found", {}, `text edit failed: "${DOCUMENT_TEXT}" is not present`);
  const failure = describeFailure(error);

  expect(JSON.stringify(failure.chain)).not.toContain(DOCUMENT_TEXT);
  expect(failure.error.stack).not.toContain(DOCUMENT_TEXT);
  expect((failure.error.cause as Error).stack).not.toContain(DOCUMENT_TEXT);
});

it("builds the host's error as a chain of copies, each with its original stack", () => {
  const root = new RangeError("Invalid array length");
  const failure = describeFailure(ours("document", "page-rebuild-failed", { pageIndex: 0 }, "rebuild failed", root), "Applying a change");

  expect(failure.error).toBeInstanceOf(EditorError);
  expect(failure.error.message).toBe("Applying a change: page-rebuild-failed");

  const documentLink = failure.error.cause as Error;
  const rootLink = documentLink.cause as Error;

  expect(documentLink.message).toBe("page-rebuild-failed");
  expect(rootLink).not.toBe(root);
  expect(rootLink).toMatchObject({ name: "RangeError", message: "Invalid array length" });
  expect(rootLink.stack).toContain("describe-failure.test.ts");
});

it("calls a failure with no error of ours in it unexpected, and says what was thrown", () => {
  expect(describeFailure(new TypeError("x is undefined"))).toMatchObject({
    code: "unexpected",
    message: "unexpected: TypeError: x is undefined",
    chain: [{ origin: "foreign", code: "TypeError", message: "x is undefined" }],
  });
  expect(describeFailure("Invalid PDF structure").chain).toEqual([
    { origin: "foreign", code: "non-error", message: "Invalid PDF structure" },
  ]);
});

it("stops at a cycle in the cause chain", () => {
  const first = new Error("first");
  const second = new Error("second", { cause: first });

  first.cause = second;

  expect(describeFailure(first).chain).toHaveLength(2);
});

it("hands the host an EditorError that already carries the code, the facts and the chain", () => {
  const error = toEditorError(ours("document", "page-range-empty", { partIndex: 0, pageCount: 1 }, "range 5-6 is empty"));

  expect(error).toBeInstanceOf(EditorError);
  expect(error).toMatchObject({ code: "page-range-empty", facts: { partIndex: 0, pageCount: 1 }, message: "page-range-empty" });
  expect(error.chain).toEqual([{ origin: "ours", layer: "document", code: "page-range-empty", facts: { partIndex: 0, pageCount: 1 } }]);
  expect(toEditorError(error)).toBe(error);
});
