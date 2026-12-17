import { expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { createDocumentSession } from "@editor/document/model/document-session";
import type { DocumentPrimitive } from "@editor/document/model/primitive";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import { createFakeWriter, fakePdfSource } from "@editor/document/testing/fake-writer";
import type { EditorErrorReport } from "../contract/editor";
import { createErrorReporter } from "./create-error-reporter";
import { withErrorReporting } from "./with-error-reporting";

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };

function insertText(text: string): DocumentPrimitive {
  return { kind: "insert-text-object", pageId: "page-1", position: { x: 10, y: 20 }, text, fontSize: 14 };
}

function setup() {
  const reportList: EditorErrorReport[] = [];
  const writer = createFakeWriter({ refuse: (_pageId, textList) => textList.some((text) => text.text === "refused") });
  const session = createDocumentSession({ writer, source: fakePdfSource() });
  const reporter = createErrorReporter({
    onError: (report) => reportList.push(report),
    now: () => 0,
    context: () => ({ document: { byteLength: 100 } }),
  });

  const degradationList: EngineDegradation[] = [];

  return { session: withErrorReporting(session, reporter, degradationList), reportList, degradationList };
}

it("reports a refused change under its operation and still rejects, for the feature to react", async () => {
  const { session, reportList } = setup();

  await expect(session.submitChange(applyList, [insertText("refused")])).rejects.toThrow();

  expect(reportList).toMatchObject([
    { operation: "change.submit", code: "no-glyph", facts: { changeType: "apply-list", pageIndex: 0 } },
  ]);
});

it("records the changes and steps that succeeded as breadcrumbs of the next report", async () => {
  const { session, reportList } = setup();

  await session.submitChange(applyList, [insertText("Hello")]);
  await session.undo();
  await session.redo();
  await session.submitChange(applyList, [insertText("refused")]).catch(() => undefined);

  expect(reportList[0]?.breadcrumbs.map(({ operation, ok }) => [operation, ok])).toEqual([
    ["change.submit", true],
    ["history.undo", true],
    ["history.redo", true],
  ]);
});

it("passes reads straight to the session", async () => {
  const { session } = setup();

  await session.submitChange(applyList, [insertText("Hello")]);

  expect(session.getSnapshot().canUndo).toBe(true);
});

// No engine tells of a degradation yet (`EngineDegradationCode` has no codes): the mechanism with a stand-in one.
const fontFallback = { code: "font-fallback", facts: { font: "Lato-Italic" } } as unknown as EngineDegradation;

it("reports what the writer did worse than asked as a warning, once the change it came with succeeded", async () => {
  const { session, reportList, degradationList } = setup();

  degradationList.push(fontFallback);
  await session.submitChange(applyList, [insertText("Hello")]);

  expect(reportList).toMatchObject([
    { operation: "change.submit", severity: "warning", code: "font-fallback", facts: { changeType: "apply-list", font: "Lato-Italic" } },
  ]);
  expect(degradationList).toEqual([]);
});

it("drops what the writer did worse than asked when the change failed: the core rolled it back", async () => {
  const { session, reportList, degradationList } = setup();

  degradationList.push(fontFallback);
  await session.submitChange(applyList, [insertText("refused")]).catch(() => undefined);

  expect(reportList.map((report) => report.severity)).toEqual(["error"]);
  expect(degradationList).toEqual([]);
});
