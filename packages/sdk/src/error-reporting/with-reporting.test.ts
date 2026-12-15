import { expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { createDocumentSession } from "@editor/document/model/document-session";
import type { DocumentPrimitive } from "@editor/document/model/primitive";
import { createFakeWriter, fakePdfSource } from "@editor/document/testing/fake-writer";
import type { EditorErrorReport } from "../contract/editor";
import { createErrorReporter } from "./create-error-reporter";
import { withReporting } from "./with-reporting";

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
    context: () => ({ editor: { version: "1.2.3" }, document: { byteLength: 100 } }),
  });

  return { session: withReporting(session, reporter), reportList };
}

it("reports a refused change under its operation and still rejects, for the feature to react", async () => {
  const { session, reportList } = setup();

  await expect(session.applyChange(applyList, [insertText("refused")])).rejects.toThrow();

  expect(reportList).toMatchObject([
    { operation: "change.apply", code: "no-glyph", facts: { changeType: "apply-list", pageIndex: 0 } },
  ]);
});

it("records the changes and steps that succeeded as breadcrumbs of the next report", async () => {
  const { session, reportList } = setup();

  await session.applyChange(applyList, [insertText("Hello")]);
  await session.undo();
  await session.redo();
  await session.applyChange(applyList, [insertText("refused")]).catch(() => undefined);

  expect(reportList[0]?.breadcrumbs.map(({ operation, ok }) => [operation, ok])).toEqual([
    ["change.apply", true],
    ["history.undo", true],
    ["history.redo", true],
  ]);
});

it("passes reads straight to the session", async () => {
  const { session } = setup();

  await session.applyChange(applyList, [insertText("Hello")]);

  expect(session.getSnapshot().canUndo).toBe(true);
});
