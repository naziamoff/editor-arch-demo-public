import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { DocumentWriter } from "@editor/engine-contract/document-writer";
import { createFakeWriter, fakePdfSource, type FakeWriter } from "../testing/fake-writer";
import type { ChangeKind } from "./change-kind";
import { createDocumentSession, type DocumentSession, type DocumentSnapshot } from "./document-session";
import type { DocumentPrimitive } from "./primitive";

/**
 * Operations that overlap. A change waits for the writer to rebuild its page, and the user does not wait for it: the
 * next change, an undo or closing the editor can start before it ends. Each operation is right on its own (the other
 * tests check that); these check they stay right whatever order the writer finishes in. `fc.scheduler()` picks the
 * order and gives a seed that replays it exactly, so no test here waits on time.
 */

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };

/** The writer refuses any text holding this, as the real one refuses a glyph no font has. */
const UNSETTABLE = "✗";

type Operation =
  | { kind: "insert-text"; pageIndex: number; text: string }
  | { kind: "insert-highlight"; pageIndex: number; x: number }
  | { kind: "undo" }
  | { kind: "redo" };

const insertArb: fc.Arbitrary<Operation> = fc.oneof(
  fc.record({
    kind: fc.constant("insert-text" as const),
    pageIndex: fc.nat({ max: 2 }),
    // Two times in three a word the writer sets, otherwise one it refuses: refusals have to come up often.
    text: fc.oneof({ weight: 2, arbitrary: fc.stringMatching(/^[a-z]{1,6}$/) }, { weight: 1, arbitrary: fc.constant(`no ${UNSETTABLE}`) }),
  }),
  fc.record({ kind: fc.constant("insert-highlight" as const), pageIndex: fc.nat({ max: 2 }), x: fc.integer({ min: 0, max: 300 }) }),
);
const operationArb: fc.Arbitrary<Operation> = fc.oneof(
  { weight: 3, arbitrary: insertArb },
  { weight: 1, arbitrary: fc.constant({ kind: "undo" as const }) },
  { weight: 1, arbitrary: fc.constant({ kind: "redo" as const }) },
);

function openSession(writer: DocumentWriter): DocumentSession {
  return createDocumentSession({ writer, source: fakePdfSource([["Title"], ["Second page"], []]) });
}

function refusingWriter(): FakeWriter {
  return createFakeWriter({ refuse: (_pageId, textList) => textList.some((text) => text.text.includes(UNSETTABLE)) });
}

/** The writer with its rebuilds finishing when the scheduler says, not in the order they were asked for. */
function scheduledWriter(writer: FakeWriter, scheduler: fc.Scheduler): FakeWriter {
  return { ...writer, renderPageText: scheduler.scheduleFunction(writer.renderPageText) };
}

function run(session: DocumentSession, operation: Operation): Promise<void> {
  if (operation.kind === "undo") return session.undo();
  if (operation.kind === "redo") return session.redo();

  const pageId = session.getSnapshot().pageIdList[operation.pageIndex];

  if (pageId === undefined) throw new Error(`no page ${operation.pageIndex}`);

  const primitive: DocumentPrimitive =
    operation.kind === "insert-text"
      ? { kind: "insert-text-object", pageId, position: { x: 40, y: 200 }, text: operation.text, fontSize: 12 }
      : { kind: "insert-mark-object", pageId, mark: { type: "highlight", position: { x: operation.x, y: 10 }, width: 30, height: 10, color: "#ffff00" } };

  return session.submitChange(applyList, [primitive]);
}

/** What the document holds and what its history offers, without ids: two sessions give their objects different ones. */
function contentView(snapshot: DocumentSnapshot) {
  return {
    pageList: snapshot.pageIdList.map((pageId) => ({
      pageId,
      objectList: (snapshot.pageById[pageId]?.objectList ?? []).map(({ id: _id, ...pageObject }) => pageObject),
    })),
    canUndo: snapshot.canUndo,
    canRedo: snapshot.canRedo,
  };
}

/** Pages whose text, as the writer last set it, differs from the text the document shows on them. */
function pagesOutOfStep(writer: FakeWriter, snapshot: DocumentSnapshot): string[] {
  return snapshot.pageIdList.filter((pageId) => {
    const written = writer.renderedTextByPageId.get(pageId);

    if (written === undefined) return false;

    const shown = (snapshot.pageById[pageId]?.objectList ?? []).flatMap((pageObject) => (pageObject.type === "text" ? [pageObject.text] : []));

    return JSON.stringify(written.filter((text) => text.text.trim().length > 0).map((text) => text.text)) !== JSON.stringify(shown);
  });
}

/**
 * Starts every operation at once, lets the scheduler finish them in its order, and returns the order they settled in,
 * each with whether the session took it.
 */
async function runOverlapping(session: DocumentSession, operationList: readonly Operation[], scheduler: fc.Scheduler) {
  const settledList: { operation: Operation; accepted: boolean }[] = [];
  const runningList = operationList.map((operation) =>
    run(session, operation).then(
      () => settledList.push({ operation, accepted: true }),
      () => settledList.push({ operation, accepted: false }),
    ),
  );

  await scheduler.waitAll();
  await Promise.all(runningList);

  return settledList;
}

describe("operations that overlap", () => {
  // Known gap: a change computes its next state when it starts and stores it when the writer is done, with nothing
  // making the next change wait. A change that finishes later writes over one that finished in between, so a
  // confirmed change is lost from the document, the export and the history.
  it.fails("end the document as if they had run one by one, in the order they finished", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), fc.array(operationArb, { minLength: 2, maxLength: 6 }), async (scheduler, operationList) => {
        const writer = refusingWriter();
        const session = openSession(scheduledWriter(writer, scheduler));
        const settledList = await runOverlapping(session, operationList, scheduler);

        const replayWriter = refusingWriter();
        const replay = openSession(replayWriter);

        for (const { operation, accepted } of settledList) {
          const replayAccepted = await run(replay, operation).then(
            () => true,
            () => false,
          );

          expect(replayAccepted).toBe(accepted);
        }

        expect(contentView(session.getSnapshot())).toEqual(contentView(replay.getSnapshot()));
      }),
    );
  });

  it.fails("leave every page the writer rebuilt showing the text the document holds", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), fc.array(insertArb, { minLength: 2, maxLength: 6 }), async (scheduler, operationList) => {
        const writer = refusingWriter();
        const session = openSession(scheduledWriter(writer, scheduler));

        await runOverlapping(session, operationList, scheduler);

        expect(pagesOutOfStep(writer, session.getSnapshot())).toEqual([]);
      }),
    );
  });

  it.fails("export every change the session confirmed", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), fc.array(insertArb, { minLength: 2, maxLength: 6 }), async (scheduler, operationList) => {
        const writer = refusingWriter();
        const session = openSession(scheduledWriter(writer, scheduler));
        const settledList = await runOverlapping(session, operationList, scheduler);

        await session.exportBytes();

        const exportedHighlightCount = Object.values(writer.savedPaintList.at(-1) ?? {}).flat().length;
        const confirmedHighlightCount = settledList.filter(({ operation, accepted }) => accepted && operation.kind === "insert-highlight").length;

        expect(exportedHighlightCount).toBe(confirmedHighlightCount);
      }),
    );
  });
});

describe("closing while operations are still running", () => {
  // Known gap: closing hands the writer back at once, and the changes still running go on calling it and telling
  // listeners about pages that are gone.
  it.fails("calls the writer no more once it is closed, and every running operation still settles", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), fc.array(insertArb, { minLength: 1, maxLength: 4 }), async (scheduler, operationList) => {
        const writer = refusingWriter();
        const callAfterCloseList: string[] = [];
        let closed = false;
        const watched: FakeWriter = {
          ...scheduledWriter(writer, scheduler),
          getBytes: () => {
            if (closed) callAfterCloseList.push("getBytes");

            return writer.getBytes();
          },
          measureText: (pageId, text) => {
            if (closed) callAfterCloseList.push("measureText");

            return writer.measureText(pageId, text);
          },
          close: () => {
            closed = true;
          },
        };
        const session = openSession(watched);
        const runningList = operationList.map((operation) => run(session, operation).catch(() => undefined));

        session.destroy();
        await scheduler.waitAll();
        await Promise.all(runningList);

        expect(callAfterCloseList).toEqual([]);
      }),
    );
  });
});

describe("a highlight put while a text edit waits for the writer", () => {
  // The case the random runs above find, written out: it stays here once fixed, as the example of the gap.
  it.fails("stays in the document and in the export", async () => {
    const writer = createFakeWriter();
    let finishRebuild = () => {};
    const slowWriter: FakeWriter = {
      ...writer,
      renderPageText: (pageId, textList) =>
        new Promise<void>((resolve) => {
          finishRebuild = () => resolve(writer.renderPageText(pageId, textList));
        }),
    };
    const session = openSession(slowWriter);
    const pageId = "page-1";

    const textEdit = session.submitChange(applyList, [{ kind: "insert-text-object", pageId, position: { x: 40, y: 200 }, text: "edited", fontSize: 12 }]);

    await session.submitChange(applyList, [
      { kind: "insert-mark-object", pageId, mark: { type: "highlight", position: { x: 10, y: 10 }, width: 30, height: 10, color: "#ffff00" } },
    ]);
    finishRebuild();
    await textEdit;
    await session.exportBytes();

    const typeList = (session.getSnapshot().pageById[pageId]?.objectList ?? []).map((pageObject) => pageObject.type);

    expect(typeList).toContain("highlight");
    expect(typeList).toContain("text");
    expect(writer.savedPaintList.at(-1)?.[pageId]).toHaveLength(1);
  });
});
