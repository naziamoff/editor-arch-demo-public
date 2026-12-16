import { expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { createDocumentSession } from "@editor/document/model/document-session";
import type { DocumentPrimitive } from "@editor/document/model/primitive";
import { createFakeWriter, fakePdfSource } from "@editor/document/testing/fake-writer";
import type { NotifyHostAboutEvent } from "@editor/editor/shared/events/event-catalog";
import type { EngineDegradation } from "@editor/engine-contract/engine-degradation";
import { withDegradationEvents } from "./with-degradation-events";

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };

function insertText(text: string): DocumentPrimitive {
  return { kind: "insert-text-object", pageId: "page-1", position: { x: 10, y: 20 }, text, fontSize: 14 };
}

function fontFallback(font: string): EngineDegradation {
  return {
    code: "font-fallback",
    facts: { engine: "pdflib", font, fallback: "Helvetica-Oblique", scripts: "latin", pageIndex: 0 },
  };
}

// The fake writer tells of no degradation: the test puts one where the writer would, as the change runs.
function setup() {
  const eventList: [string, unknown][] = [];
  const notifyHostAboutEvent: NotifyHostAboutEvent = (name, payload) => eventList.push([name, payload]);
  const writer = createFakeWriter({ refuse: (_pageId, textList) => textList.some((text) => text.text === "refused") });
  const degradationList: EngineDegradation[] = [];
  const session = withDegradationEvents(createDocumentSession({ writer, source: fakePdfSource() }), degradationList, notifyHostAboutEvent);

  return { session, eventList, degradationList };
}

it("tells the host what the writer did worse than asked, once the change it came with succeeded", async () => {
  const { session, eventList, degradationList } = setup();

  degradationList.push(fontFallback("Lato-Italic"));
  await session.applyChange(applyList, [insertText("Hello")]);

  expect(eventList).toEqual([
    ["text.fontFallback", { pageIndex: 0, font: "Lato-Italic", fallback: "Helvetica-Oblique", scripts: "latin" }],
  ]);
  expect(degradationList).toEqual([]);
});

it("drops it when the change failed: the core rolled the change back, and the change still rejects", async () => {
  const { session, eventList, degradationList } = setup();

  degradationList.push(fontFallback("Lato-Italic"));

  await expect(session.applyChange(applyList, [insertText("refused")])).rejects.toThrow();
  expect(eventList).toEqual([]);
  expect(degradationList).toEqual([]);
});

it("tells it once per font, however many rebuilds, undos and redos hit it", async () => {
  const { session, eventList, degradationList } = setup();

  degradationList.push(fontFallback("Lato-Italic"));
  await session.applyChange(applyList, [insertText("Hello")]);
  degradationList.push(fontFallback("Lato-Italic"));
  await session.undo();
  degradationList.push(fontFallback("Arial"));
  await session.redo();

  expect(eventList.map(([, payload]) => (payload as { font: string }).font)).toEqual(["Lato-Italic", "Arial"]);
});
