import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { DocumentWriter } from "@editor/engine-contract/document-writer";
import { createFakeWriter, fakePdfSource, type FakeWriter } from "../testing/fake-writer";
import type { ChangeKind } from "./change-kind";
import { DocumentError } from "./document-error";
import { createDocumentSession, type DocumentSession, type DocumentSessionAdapters, type DocumentSnapshot } from "./document-session";
import type { DocumentPrimitive, PageTurn } from "./primitive";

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

  await scheduler.waitIdle();
  await Promise.all(runningList);

  return settledList;
}

describe("operations that overlap", () => {
  it("end the document as if they had run one by one, in the order they finished", async () => {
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

  it("leave every page the writer rebuilt showing the text the document holds", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), fc.array(insertArb, { minLength: 2, maxLength: 6 }), async (scheduler, operationList) => {
        const writer = refusingWriter();
        const session = openSession(scheduledWriter(writer, scheduler));

        await runOverlapping(session, operationList, scheduler);

        expect(pagesOutOfStep(writer, session.getSnapshot())).toEqual([]);
      }),
    );
  });

  it("export every change the session confirmed", async () => {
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
  it("calls the writer no more once it is closed, and every running operation still settles", async () => {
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
        await scheduler.waitIdle();
        await Promise.all(runningList);

        expect(callAfterCloseList).toEqual([]);
      }),
    );
  });
});

describe("a highlight put while a text edit waits for the writer", () => {
  // The case the random runs above found first, written out.
  it("stays in the document and in the export", async () => {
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

// Below, requests are of every kind and are asked for at different times. Whether one has settled is read after a turn
// of the event loop, never awaited, so a request that hangs fails its test at once.

const FILE_TEXT_BY_PAGE_ID: Record<string, string[]> = { "page-1": ["Title"], "page-2": ["Second page"], "page-3": [] };
const TITLE_ID = "pdf-text-1-0";
const SESSION_CLOSED = { fault: { layer: "document", code: "session-closed" } };

type SessionRequest = { kind: "change"; primitiveList: DocumentPrimitive[] } | { kind: "undo" } | { kind: "redo" } | { kind: "export" };

/** A request together with how it ended, if it has. */
interface Asked {
  request: SessionRequest;
  state: "running" | "accepted" | "refused";
  cause?: unknown;
}

function insertText(pageId: string, text: string): DocumentPrimitive {
  return { kind: "insert-text-object", pageId, position: { x: 40, y: 200 }, text, fontSize: 12 };
}

function insertHighlight(pageId: string, x = 10): DocumentPrimitive {
  return { kind: "insert-mark-object", pageId, mark: { type: "highlight", position: { x, y: 10 }, width: 30, height: 10, color: "#ffff00" } };
}

function insertField(pageId: string): DocumentPrimitive {
  return {
    kind: "insert-mark-object",
    pageId,
    mark: { type: "form-field", fieldKind: "text", position: { x: 40, y: 60 }, width: 150, height: 21, ordinal: 1, name: "", required: false, fontSize: null, hint: "", multiline: false, radioGroup: null, optionList: [], dateFormat: null, value: "", checked: false, signature: null },
  };
}

function change(...primitiveList: DocumentPrimitive[]): SessionRequest {
  return { kind: "change", primitiveList };
}

const undo: SessionRequest = { kind: "undo" };
const redo: SessionRequest = { kind: "redo" };
const exportFile: SessionRequest = { kind: "export" };

/** Lets everything that waits for nobody outside happen: one turn of the event loop, however many promises it takes. */
function microtasksDone(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

/** Asks for `request` and notes how it ends; `onSettled` hears it at that moment. */
function ask(session: DocumentSession, request: SessionRequest, onSettled: (asked: Asked) => void = () => undefined): Asked {
  const asked: Asked = { request, state: "running" };
  const start = (): Promise<unknown> => {
    if (request.kind === "undo") return session.undo();
    if (request.kind === "redo") return session.redo();
    if (request.kind === "export") return session.exportBytes();

    return session.submitChange(applyList, request.primitiveList);
  };

  start().then(
    () => {
      asked.state = "accepted";
      onSettled(asked);
    },
    (cause: unknown) => {
      asked.state = "refused";
      asked.cause = cause;
      onSettled(asked);
    },
  );

  return asked;
}

function textOf(session: DocumentSession, pageId: string): string[] {
  return (session.getSnapshot().pageById[pageId]?.objectList ?? []).flatMap((pageObject) => (pageObject.type === "text" ? [pageObject.text] : []));
}

function highlightXListOf(snapshot: DocumentSnapshot, pageId: string): number[] {
  return (snapshot.pageById[pageId]?.objectList ?? []).flatMap((pageObject) => (pageObject.type === "highlight" ? [pageObject.position.x] : []));
}

/** The document as a file made of it shows it. */
function fileViewOf(snapshot: DocumentSnapshot) {
  return {
    pageList: snapshot.pageIdList.map((pageId) => {
      const objectList = snapshot.pageById[pageId]?.objectList ?? [];

      return {
        pageId,
        turn: snapshot.pageById[pageId]?.turn,
        textList: objectList.flatMap((pageObject) => (pageObject.type === "text" ? [pageObject.text] : [])),
        highlightXList: highlightXListOf(snapshot, pageId),
        fieldCount: objectList.filter((pageObject) => pageObject.type === "form-field").length,
      };
    }),
    locked: snapshot.asksForPassword,
  };
}

/** The same view of what the latest `save` was given, with the text the writer's pages have now. */
function fileViewOfLastSave(writer: FakeWriter): ReturnType<typeof fileViewOf> {
  return {
    pageList: (writer.savedPageListList.at(-1) ?? []).map(({ pageId, turn }) => ({
      pageId,
      turn,
      textList: (writer.renderedTextByPageId.get(pageId)?.map(({ text }) => text) ?? FILE_TEXT_BY_PAGE_ID[pageId] ?? []).filter((text) => text.trim().length > 0),
      highlightXList: (writer.savedPaintList.at(-1)?.[pageId] ?? []).flatMap((command) => (command.kind === "fill-rect" ? [command.x] : [])),
      fieldCount: writer.savedFormFieldsList.at(-1)?.[pageId]?.length ?? 0,
    })),
    locked: writer.savedPasswordList.at(-1) !== null,
  };
}

/** What a reader sees at each step of the history: undone to its start, then redone to its end. */
async function walkHistory(session: DocumentSession) {
  const view = () => ({ file: fileViewOf(session.getSnapshot()), content: contentView(session.getSnapshot()) });
  const viewList = [view()];

  while (session.getSnapshot().canUndo) {
    await session.undo();
    viewList.push(view());
  }
  while (session.getSnapshot().canRedo) {
    await session.redo();
    viewList.push(view());
  }

  return viewList;
}

/** A session whose writer ends each rebuild and each file only when the test says so. */
function openHeld(adapters: Pick<DocumentSessionAdapters, "onBytesChange" | "onRollbackFailed"> = {}) {
  const writer = createFakeWriter();
  const callList: string[] = [];
  const waitingList: { work: "rebuild" | "save"; finish(): void; refuse(cause: unknown): void }[] = [];
  const hold = <T>(work: "rebuild" | "save", answer: () => Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      waitingList.push({ work, finish: () => resolve(answer()), refuse: reject });
    });
  const heldWriter: FakeWriter = {
    ...writer,
    renderPageText: (pageId, textList) => {
      callList.push(`rebuild ${pageId}`);

      return hold("rebuild", () => writer.renderPageText(pageId, textList));
    },
    save: (...saved) => {
      const file = writer.save(...saved);

      callList.push("save");

      return hold("save", () => file);
    },
    close: () => {
      callList.push("close");
    },
  };
  const session = createDocumentSession({ writer: heldWriter, source: fakePdfSource([["Title"], ["Second page"], []]), ...adapters });
  const takeNext = async (work?: "rebuild" | "save") => {
    await microtasksDone();

    const index = waitingList.findIndex((waiting) => work === undefined || waiting.work === work);
    const [waiting] = index === -1 ? [] : waitingList.splice(index, 1);

    if (waiting === undefined) throw new Error(`the writer is not busy with ${work ?? "anything"}`);

    return waiting;
  };

  return {
    writer,
    session,
    /** What the writer was asked to do, in order, whether or not it has ended. */
    callList,
    /** Ends what the writer has been busy with longest, of the given work or any, and lets what follows from it happen. */
    finishNext: async (work?: "rebuild" | "save") => {
      (await takeNext(work)).finish();
      await microtasksDone();
    },
    refuseNext: async (cause: unknown = new Error("the writer refused")) => {
      (await takeNext()).refuse(cause);
      await microtasksDone();
    },
    /** Asks for a change and lets the writer do all of it. */
    make: async (...primitiveList: DocumentPrimitive[]) => {
      const asked = ask(session, change(...primitiveList));

      await microtasksDone();
      while (waitingList.length > 0) {
        (await takeNext()).finish();
        await microtasksDone();
      }
      expect(asked.state).toBe("accepted");
    },
  };
}

const pageIdArb = fc.constantFrom("page-1", "page-2", "page-3");
const wordArb = fc.oneof({ weight: 3, arbitrary: fc.stringMatching(/^[a-z]{1,6}$/) }, { weight: 1, arbitrary: fc.constant(`no ${UNSETTABLE}`) });
const highlightArb = fc.tuple(pageIdArb, fc.integer({ min: 0, max: 300 })).map(([pageId, x]) => insertHighlight(pageId, x));
const textArb = fc.tuple(pageIdArb, wordArb).map(([pageId, text]) => insertText(pageId, text));
/** Names pages and the file's own text by fixed ids, so what an earlier request took away is really missing. */
const primitiveListArb: fc.Arbitrary<DocumentPrimitive[]> = fc.oneof(
  { weight: 4, arbitrary: textArb.map((text) => [text]) },
  { weight: 4, arbitrary: highlightArb.map((highlight) => [highlight]) },
  { weight: 2, arbitrary: fc.tuple(textArb, textArb) },
  { weight: 2, arbitrary: fc.tuple(textArb, highlightArb) },
  { weight: 1, arbitrary: wordArb.map((text): DocumentPrimitive[] => [{ kind: "edit-text-object", pageId: "page-1", objectId: TITLE_ID, text }]) },
  { weight: 1, arbitrary: fc.constant<DocumentPrimitive[]>([{ kind: "remove-object", pageId: "page-1", objectId: TITLE_ID }]) },
  { weight: 1, arbitrary: pageIdArb.map((pageId) => [insertField(pageId)]) },
  { weight: 2, arbitrary: pageIdArb.map((pageId): DocumentPrimitive[] => [{ kind: "remove-page", pageId }]) },
  { weight: 1, arbitrary: fc.tuple(pageIdArb, fc.constantFrom<PageTurn>(90, 180, 270)).map(([pageId, turn]): DocumentPrimitive[] => [{ kind: "rotate-page", pageId, turn }]) },
  { weight: 1, arbitrary: fc.constantFrom(["page-3", "page-2", "page-1"], ["page-2", "page-1"]).map((pageIdList): DocumentPrimitive[] => [{ kind: "order-pages", pageIdList }]) },
  { weight: 1, arbitrary: fc.constantFrom("one", "two", null).map((password): DocumentPrimitive[] => [{ kind: "set-password", password }]) },
);
const changeArb: fc.Arbitrary<SessionRequest> = primitiveListArb.map((primitiveList) => change(...primitiveList));

/** Requests in the order they are asked for, each after up to two of the rebuilds running by then have ended. */
function stepListArb(requestArb: fc.Arbitrary<SessionRequest>) {
  return fc.array(fc.record({ request: requestArb, finishFirst: fc.nat({ max: 2 }) }), { minLength: 2, maxLength: 8 });
}

const editingArb = stepListArb(fc.oneof({ weight: 5, arbitrary: changeArb }, { weight: 2, arbitrary: fc.constant(undo) }, { weight: 1, arbitrary: fc.constant(redo) }));
const editingAndExportArb = stepListArb(
  fc.oneof({ weight: 5, arbitrary: changeArb }, { weight: 1, arbitrary: fc.constant(undo) }, { weight: 1, arbitrary: fc.constant(redo) }, { weight: 2, arbitrary: fc.constant(exportFile) }),
);
/** Whether the first, second… hand-on of new bytes fails; the later ones do not. */
const bytesRefusalListArb = fc.array(fc.boolean(), { maxLength: 4 });

/** A session whose writer and bytes listener end in the scheduler's order, until `letGo`. */
function openScheduled(scheduler: fc.Scheduler, bytesRefusalList: readonly boolean[]) {
  const writer = refusingWriter();
  const outsideCallList: string[] = [];
  let scheduled = true;
  let runningRebuildCount = 0;
  let mostRebuildsAtOnce = 0;
  let runningSaveCount = 0;
  let bytesCount = 0;
  let onSave = () => {};

  /** Ends when the scheduler says. A refusal waits there with nobody listening yet, which Node would report. */
  const later = <T>(result: Promise<T>): Promise<T> => {
    result.catch(() => undefined);

    return scheduled ? scheduler.schedule(result) : result;
  };
  const watchedWriter: DocumentWriter = {
    getBytes: () => {
      outsideCallList.push("getBytes");

      return writer.getBytes();
    },
    measureText: (pageId, text) => {
      outsideCallList.push("measureText");

      return writer.measureText(pageId, text);
    },
    renderPageText: (pageId, textList) => {
      outsideCallList.push("renderPageText");
      runningRebuildCount += 1;
      mostRebuildsAtOnce = Math.max(mostRebuildsAtOnce, runningRebuildCount);

      return later(writer.renderPageText(pageId, textList)).finally(() => {
        runningRebuildCount -= 1;
      });
    },
    save: (...saved) => {
      outsideCallList.push("save");
      runningSaveCount += 1;

      const file = writer.save(...saved);

      onSave();

      return later(file).finally(() => {
        runningSaveCount -= 1;
      });
    },
    close: () => {
      outsideCallList.push("close");
    },
  };
  const session = createDocumentSession({
    writer: watchedWriter,
    source: fakePdfSource([["Title"], ["Second page"], []]),
    onBytesChange: () => {
      outsideCallList.push("onBytesChange");

      const refused = scheduled && bytesRefusalList[bytesCount++] === true;

      return later(refused ? Promise.reject(new Error("the reader cannot open the bytes")) : Promise.resolve());
    },
    onRollbackFailed: () => outsideCallList.push("onRollbackFailed"),
  });

  session.subscribe(() => outsideCallList.push("listener"));

  return {
    writer,
    session,
    /** Everything the session called: the writer, the adapters, a listener. */
    outsideCallList,
    mostRebuildsAtOnce: () => mostRebuildsAtOnce,
    runningSaveCount: () => runningSaveCount,
    hearSave: (listener: () => void) => {
      onSave = listener;
    },
    letGo: () => {
      scheduled = false;
    },
  };
}

/** Asks for each request at its time. `settledList` gets them in the order they end. */
async function askInTurn(session: DocumentSession, stepList: readonly { request: SessionRequest; finishFirst: number }[], scheduler: fc.Scheduler) {
  const askedList: Asked[] = [];
  const settledList: Asked[] = [];

  for (const { request, finishFirst } of stepList) {
    await finishSome(scheduler, finishFirst);
    askedList.push(ask(session, request, (asked) => settledList.push(asked)));
  }

  return { askedList, settledList };
}

async function finishSome(scheduler: fc.Scheduler, count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    if (scheduler.count() > 0) await scheduler.waitNext(1);
    await microtasksDone();
  }
}

async function finishAll(scheduler: fc.Scheduler): Promise<void> {
  await microtasksDone();
  while (scheduler.count() > 0) {
    await scheduler.waitIdle();
    await microtasksDone();
  }
}

/** Requests that take their turn whatever the document is: they rebuild a page, or go through the history. */
function needsItsTurn(request: SessionRequest): boolean {
  if (request.kind !== "change") return request.kind !== "export";

  // The only object the random changes edit or remove is the title, which is text.
  return request.primitiveList.some(({ kind }) => kind === "insert-text-object" || kind === "edit-text-object" || kind === "remove-object");
}

describe("changes of every kind, undo and redo, asked for at any time", () => {
  it("leave the document and every step of its history as if only the accepted ones had been asked for, one by one", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), editingArb, bytesRefusalListArb, async (scheduler, stepList, bytesRefusalList) => {
        const { session, writer, letGo } = openScheduled(scheduler, bytesRefusalList);
        const { askedList, settledList } = await askInTurn(session, stepList, scheduler);

        await finishAll(scheduler);

        expect(askedList.filter(({ state }) => state === "running")).toEqual([]);
        expect(pagesOutOfStep(writer, session.getSnapshot())).toEqual([]);

        const replay = openSession(createFakeWriter());

        for (const { request, state } of settledList) {
          if (state === "refused") continue;

          const replayed = ask(replay, request);

          await microtasksDone();
          expect(replayed.state).toBe("accepted");
        }

        letGo();
        expect(await walkHistory(session)).toEqual(await walkHistory(replay));
      }),
    );
  });

  it("rebuild one page at a time, and those that need their turn end in the order they were asked for", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), editingArb, bytesRefusalListArb, async (scheduler, stepList, bytesRefusalList) => {
        const { session, mostRebuildsAtOnce } = openScheduled(scheduler, bytesRefusalList);
        const { askedList, settledList } = await askInTurn(session, stepList, scheduler);

        await finishAll(scheduler);

        const inTurn = ({ request, state }: Asked) => state === "accepted" && needsItsTurn(request);

        expect(mostRebuildsAtOnce()).toBeLessThanOrEqual(1);
        expect(settledList.filter(inTurn).map((asked) => askedList.indexOf(asked))).toEqual(askedList.filter(inTurn).map((asked) => askedList.indexOf(asked)));
      }),
    );
  });
});

describe("a change that needs no writer, asked for while a text edit is being saved", () => {
  const caseList: { name: string; primitive: DocumentPrimitive; read(snapshot: DocumentSnapshot): unknown; before: unknown; after: unknown }[] = [
    { name: "a highlight on the page being edited", primitive: insertHighlight("page-1", 70), read: (snapshot) => highlightXListOf(snapshot, "page-1"), before: [], after: [70] },
    { name: "a turn of the page being edited", primitive: { kind: "rotate-page", pageId: "page-1", turn: 90 }, read: (snapshot) => snapshot.pageById["page-1"]?.turn, before: 0, after: 90 },
    {
      name: "a new page order",
      primitive: { kind: "order-pages", pageIdList: ["page-3", "page-1", "page-2"] },
      read: (snapshot) => snapshot.pageIdList,
      before: ["page-1", "page-2", "page-3"],
      after: ["page-3", "page-1", "page-2"],
    },
    { name: "the removal of another page", primitive: { kind: "remove-page", pageId: "page-2" }, read: (snapshot) => snapshot.pageIdList, before: ["page-1", "page-2", "page-3"], after: ["page-1", "page-3"] },
    { name: "a password", primitive: { kind: "set-password", password: "one" }, read: (snapshot) => snapshot.asksForPassword, before: false, after: true },
  ];

  it.each(caseList)("$name is confirmed at once and stays, and the first undo takes the text, the second takes it", async ({ primitive, read, before, after }) => {
    const { session, finishNext } = openHeld();
    const edit = ask(session, change(insertText("page-1", "edited")));
    const quick = ask(session, change(primitive));

    await microtasksDone();

    expect([edit.state, quick.state]).toEqual(["running", "accepted"]);
    expect(read(session.getSnapshot())).toEqual(after);
    expect(textOf(session, "page-1")).toEqual(["Title"]);

    await finishNext();

    expect(edit.state).toBe("accepted");
    expect(read(session.getSnapshot())).toEqual(after);
    expect(textOf(session, "page-1")).toEqual(["Title", "edited"]);

    ask(session, undo);
    await finishNext();

    expect(read(session.getSnapshot())).toEqual(after);
    expect(textOf(session, "page-1")).toEqual(["Title"]);

    ask(session, undo);
    await microtasksDone();

    expect(read(session.getSnapshot())).toEqual(before);
    expect(session.getSnapshot().canUndo).toBe(false);
  });
});

describe("requests asked for a few microtasks apart", () => {
  async function microtasks(count: number): Promise<void> {
    for (let i = 0; i < count; i++) await Promise.resolve();
  }

  // The random runs found the highlight's promise settling before that of the undo confirmed before it. How far apart
  // the two are asked for decides whether it shows, so every small distance is tried.
  it("settle in the order the history has them: an undo with nothing to take back, a text edit and a highlight", async () => {
    const wrongList: unknown[] = [];

    for (let beforeEdit = 0; beforeEdit <= 12; beforeEdit++) {
      for (let beforeHighlight = 0; beforeHighlight <= 24; beforeHighlight++) {
        const session = openSession(createFakeWriter());
        const settledList: string[] = [];

        ask(session, undo, () => settledList.push("undo"));
        await microtasks(beforeEdit);
        ask(session, change(insertText("page-1", "edited")), () => settledList.push("edit"));
        await microtasks(beforeHighlight);
        ask(session, change(insertHighlight("page-1", 70)), () => settledList.push("highlight"));
        await microtasksDone();

        const bothThere = textOf(session, "page-1").includes("edited") && highlightXListOf(session.getSnapshot(), "page-1").length === 1;

        // Undo takes the latest confirmed: what it leaves was confirmed first.
        await session.undo();

        const confirmedList = highlightXListOf(session.getSnapshot(), "page-1").length === 1 ? ["undo", "highlight", "edit"] : ["undo", "edit", "highlight"];

        if (!bothThere || settledList.join() !== confirmedList.join()) wrongList.push({ beforeEdit, beforeHighlight, bothThere, settledList, confirmedList });
      }
    }

    expect(wrongList).toEqual([]);
  });
});

describe("a change that needs no writer but whose place in the order matters", () => {
  it.each([undo, redo])("waits for the $kind running, and is the latest step after it", async (step) => {
    const { session, make, finishNext } = openHeld();

    await make(insertText("page-1", "first"));
    if (step.kind === "redo") {
      ask(session, undo);
      await finishNext();
    }

    const textAfterStep = step.kind === "undo" ? ["Title"] : ["Title", "first"];
    const running = ask(session, step);
    const highlight = ask(session, change(insertHighlight("page-1", 70)));

    await microtasksDone();

    expect([running.state, highlight.state]).toEqual(["running", "running"]);
    expect(highlightXListOf(session.getSnapshot(), "page-1")).toEqual([]);

    await finishNext();

    expect([running.state, highlight.state]).toEqual(["accepted", "accepted"]);
    expect(textOf(session, "page-1")).toEqual(textAfterStep);
    expect(highlightXListOf(session.getSnapshot(), "page-1")).toEqual([70]);
    expect(session.getSnapshot().canRedo).toBe(false);

    ask(session, undo);
    await microtasksDone();

    expect(highlightXListOf(session.getSnapshot(), "page-1")).toEqual([]);
    expect(textOf(session, "page-1")).toEqual(textAfterStep);
  });

  it("removes a page only after the edit being saved on it, and undo brings the page back with the edit", async () => {
    const { session, finishNext } = openHeld();
    const edit = ask(session, change(insertText("page-1", "edited")));
    const removal = ask(session, change({ kind: "remove-page", pageId: "page-1" }));

    await microtasksDone();

    expect(removal.state).toBe("running");
    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-2", "page-3"]);

    await finishNext();

    expect([edit.state, removal.state]).toEqual(["accepted", "accepted"]);
    expect(session.getSnapshot().pageIdList).toEqual(["page-2", "page-3"]);

    ask(session, undo);
    await microtasksDone();

    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-2", "page-3"]);
    expect(textOf(session, "page-1")).toEqual(["Title", "edited"]);
  });

  it("removes a page only after an edit of it that still waits behind another page's", async () => {
    const { session, finishNext } = openHeld();
    const first = ask(session, change(insertText("page-1", "first")));
    const second = ask(session, change(insertText("page-2", "second")));
    const removal = ask(session, change({ kind: "remove-page", pageId: "page-2" }));

    await finishNext();

    expect([first.state, second.state, removal.state]).toEqual(["accepted", "running", "running"]);

    await finishNext();

    expect([second.state, removal.state]).toEqual(["accepted", "accepted"]);
    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-3"]);
  });

  it("sets a password only after the change that sets one together with text, so the later one stays", async () => {
    const { session, writer, finishNext } = openHeld();

    ask(session, change(insertText("page-1", "edited"), { kind: "set-password", password: "earlier" }));

    const later = ask(session, change({ kind: "set-password", password: "later" }));

    await microtasksDone();

    expect(later.state).toBe("running");

    await finishNext();

    expect(later.state).toBe("accepted");
    expect(textOf(session, "page-1")).toEqual(["Title", "edited"]);

    ask(session, exportFile);
    await finishNext();
    ask(session, undo);
    ask(session, exportFile);
    await finishNext();

    expect(writer.savedPasswordList).toEqual(["later", "earlier"]);
  });
});

describe("a change asked for while one that touches more than text is being saved", () => {
  const caseList: {
    name: string;
    besideText: DocumentPrimitive;
    later: DocumentPrimitive;
    laterState: Asked["state"];
    read(snapshot: DocumentSnapshot): unknown;
    expected: unknown;
  }[] = [
    {
      name: "a highlight lies over the one put with the text",
      besideText: insertHighlight("page-1", 70),
      later: insertHighlight("page-1", 90),
      laterState: "accepted",
      read: (snapshot) => highlightXListOf(snapshot, "page-1"),
      expected: [70, 90],
    },
    {
      name: "a page keeps the turn given last",
      besideText: { kind: "rotate-page", pageId: "page-1", turn: 90 },
      later: { kind: "rotate-page", pageId: "page-1", turn: 180 },
      laterState: "accepted",
      read: (snapshot) => snapshot.pageById["page-1"]?.turn,
      expected: 180,
    },
    {
      name: "the pages keep the order given last",
      besideText: { kind: "order-pages", pageIdList: ["page-3", "page-1", "page-2"] },
      later: { kind: "order-pages", pageIdList: ["page-2", "page-1", "page-3"] },
      laterState: "accepted",
      read: (snapshot) => snapshot.pageIdList,
      expected: ["page-2", "page-1", "page-3"],
    },
    {
      name: "a highlight is refused on the page removed with the text",
      besideText: { kind: "remove-page", pageId: "page-2" },
      later: insertHighlight("page-2"),
      laterState: "refused",
      read: (snapshot) => snapshot.pageIdList,
      expected: ["page-1", "page-3"],
    },
  ];

  it.each(caseList)("$name", async ({ besideText, later, laterState, read, expected }) => {
    const { session, finishNext } = openHeld();
    const first = ask(session, change(insertText("page-1", "edited"), besideText));
    const second = ask(session, change(later));

    await microtasksDone();

    expect([first.state, second.state]).toEqual(["running", "running"]);

    await finishNext();

    expect([first.state, second.state]).toEqual(["accepted", laterState]);
    expect(read(session.getSnapshot())).toEqual(expected);
    expect(textOf(session, "page-1")).toEqual(["Title", "edited"]);
  });
});

describe("once an earlier request is over", () => {
  type Held = ReturnType<typeof openHeld>;

  const undoOne = async ({ session, make, finishNext }: Held) => {
    await make(insertText("page-2", "earlier"));
    ask(session, undo);
    await finishNext();
  };
  const caseList: { name: string; finishEarlier(held: Held): Promise<void> }[] = [
    { name: "a text edit", finishEarlier: ({ make }) => make(insertText("page-2", "earlier")) },
    {
      name: "a refused text edit",
      finishEarlier: async ({ session, refuseNext }) => {
        ask(session, change(insertText("page-2", "earlier")));
        await refuseNext();
      },
    },
    { name: "an undo", finishEarlier: undoOne },
    {
      name: "a redo",
      finishEarlier: async (held) => {
        await undoOne(held);
        ask(held.session, redo);
        await held.finishNext();
      },
    },
  ];

  it.each(caseList)("$name holds up no highlight put during the next text edit", async ({ finishEarlier }) => {
    const held = openHeld();

    await finishEarlier(held);

    const edit = ask(held.session, change(insertText("page-1", "edited")));
    const highlight = ask(held.session, change(insertHighlight("page-1", 70)));

    await microtasksDone();

    expect([edit.state, highlight.state]).toEqual(["running", "accepted"]);
    expect(highlightXListOf(held.session.getSnapshot(), "page-1")).toEqual([70]);
  });
});

describe("undo and redo asked for while something runs", () => {
  it("undo waits for the text edit and takes it back, and redo repeats it", async () => {
    const { session, make, finishNext } = openHeld();

    await make(insertHighlight("page-1"));

    const edit = ask(session, change(insertText("page-1", "edited")));
    const undone = ask(session, undo);
    const redone = ask(session, redo);

    await finishNext();

    expect([edit.state, undone.state]).toEqual(["accepted", "running"]);

    await finishNext();

    expect([undone.state, redone.state]).toEqual(["accepted", "running"]);
    expect(textOf(session, "page-1")).toEqual(["Title"]);
    expect(highlightXListOf(session.getSnapshot(), "page-1")).toEqual([10]);

    await finishNext();

    expect(redone.state).toBe("accepted");
    expect(textOf(session, "page-1")).toEqual(["Title", "edited"]);
  });

  it("undo takes back the step before when the edit it waited for is refused", async () => {
    const { session, make, finishNext, refuseNext } = openHeld();

    await make(insertText("page-1", "kept until undone"));

    const edit = ask(session, change(insertText("page-2", "refused")));
    const undone = ask(session, undo);

    await refuseNext();
    await finishNext();

    expect([edit.state, undone.state]).toEqual(["refused", "accepted"]);
    expect(textOf(session, "page-1")).toEqual(["Title"]);
    expect(session.getSnapshot().canUndo).toBe(false);
  });

  it("each of several at once is a step of its own, and one with nothing left to do resolves", async () => {
    const { session, callList, make, finishNext } = openHeld();

    await make(insertText("page-1", "one"));
    await make(insertText("page-2", "two"));
    callList.length = 0;

    const undoneList = [ask(session, undo), ask(session, undo), ask(session, undo)];

    await finishNext();
    await finishNext();

    expect(undoneList.map(({ state }) => state)).toEqual(["accepted", "accepted", "accepted"]);
    expect([textOf(session, "page-1"), textOf(session, "page-2")]).toEqual([["Title"], ["Second page"]]);

    const redoneList = [ask(session, redo), ask(session, redo), ask(session, redo)];

    await finishNext();
    await finishNext();

    expect(redoneList.map(({ state }) => state)).toEqual(["accepted", "accepted", "accepted"]);
    expect([textOf(session, "page-1"), textOf(session, "page-2")]).toEqual([
      ["Title", "one"],
      ["Second page", "two"],
    ]);
    expect(callList).toEqual(["rebuild page-2", "rebuild page-1", "rebuild page-1", "rebuild page-2"]);
  });

  it("redo does nothing after the text edit that left nothing to repeat", async () => {
    const { session, callList, make, finishNext } = openHeld();

    await make(insertText("page-1", "undone"));
    ask(session, undo);
    await finishNext();
    callList.length = 0;

    ask(session, change(insertText("page-2", "edited")));

    const redone = ask(session, redo);

    await finishNext();

    expect(redone.state).toBe("accepted");
    expect(textOf(session, "page-1")).toEqual(["Title"]);
    expect(callList).toEqual(["rebuild page-2"]);
  });
});

describe("a change that waited", () => {
  const editTitle = change({ kind: "edit-text-object", pageId: "page-1", objectId: TITLE_ID, text: "Changed" });

  it("is refused for an object the change before it took away", async () => {
    const { session, finishNext } = openHeld();
    const removal = ask(session, change({ kind: "remove-object", pageId: "page-1", objectId: TITLE_ID }));
    const edit = ask(session, editTitle);

    await finishNext();

    expect([removal.state, edit.state]).toEqual(["accepted", "refused"]);
    expect(edit.cause).toMatchObject({ fault: { layer: "document", code: "unknown-object" } });
    expect(textOf(session, "page-1")).toEqual([]);
  });

  it("is done to an object the undo before it brought back", async () => {
    const { session, make, finishNext } = openHeld();

    await make({ kind: "remove-object", pageId: "page-1", objectId: TITLE_ID });
    ask(session, undo);

    const edit = ask(session, editTitle);

    await finishNext();
    await finishNext();

    expect(edit.state).toBe("accepted");
    expect(textOf(session, "page-1")).toEqual(["Changed"]);
  });
});

describe("a refusal while other requests run", () => {
  it("puts back the pages already rebuilt, keeps the highlight put meanwhile, and only then lets the next edit run", async () => {
    const { session, writer, callList, finishNext, refuseNext } = openHeld();
    const cause = new Error("no glyph");
    const refused = ask(session, change(insertText("page-1", "half"), insertText("page-2", "refused")));
    const next = ask(session, change(insertText("page-1", "next")));

    await finishNext();

    const highlight = ask(session, change(insertHighlight("page-1", 70)));

    await refuseNext(cause);

    expect(highlight.state).toBe("accepted");
    expect(callList).toEqual(["rebuild page-1", "rebuild page-2", "rebuild page-1"]);

    await finishNext();
    await finishNext();

    expect([refused.state, next.state]).toEqual(["refused", "accepted"]);
    expect(refused.cause).toMatchObject({ fault: { layer: "document", code: "page-rebuild-failed" }, cause });
    expect(fileViewOf(session.getSnapshot()).pageList).toMatchObject([
      { textList: ["Title", "next"], highlightXList: [70] },
      { textList: ["Second page"], highlightXList: [] },
      { textList: [], highlightXList: [] },
    ]);
    expect(writer.renderedTextByPageId.get("page-1")?.map(({ text }) => text)).toEqual(["Title", "next"]);

    ask(session, undo);
    await finishNext();

    expect(textOf(session, "page-1")).toEqual(["Title"]);
    expect(highlightXListOf(session.getSnapshot(), "page-1")).toEqual([70]);
  });

  it("keeps the highlight put while the new bytes were handed on in vain", async () => {
    let refuseBytes: (cause: unknown) => void = () => undefined;
    const { session, writer, finishNext } = openHeld({
      onBytesChange: () =>
        new Promise<void>((_resolve, reject) => {
          refuseBytes = reject;
        }),
    });
    const cause = new Error("the reader cannot open the bytes");
    const edit = ask(session, change(insertText("page-1", "edited")));

    await finishNext();

    const highlight = ask(session, change(insertHighlight("page-1", 70)));

    await microtasksDone();
    refuseBytes(cause);
    await microtasksDone();
    await finishNext();

    expect([edit.state, highlight.state]).toEqual(["refused", "accepted"]);
    expect(edit.cause).toMatchObject({ fault: { layer: "document", code: "bytes-refresh-failed" }, cause });
    expect(fileViewOf(session.getSnapshot()).pageList[0]).toMatchObject({ textList: ["Title"], highlightXList: [70] });
    expect(writer.renderedTextByPageId.get("page-1")?.map(({ text }) => text)).toEqual(["Title"]);
  });

  it("leaves a refused undo to the one after it, which takes back the same step", async () => {
    const { session, make, finishNext, refuseNext } = openHeld();

    await make(insertText("page-1", "one"));
    await make(insertText("page-1", "two"));

    const refused = ask(session, undo);
    const undone = ask(session, undo);

    await refuseNext();
    await finishNext();

    expect([refused.state, undone.state]).toEqual(["refused", "accepted"]);
    expect(textOf(session, "page-1")).toEqual(["Title", "one"]);
    expect(session.getSnapshot()).toMatchObject({ canUndo: true, canRedo: true });
  });
});

describe("an export asked for while other requests run", () => {
  it("is always of one moment of the document, and holds all that was asked for before it", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), editingAndExportArb, bytesRefusalListArb, async (scheduler, stepList, bytesRefusalList) => {
        const { session, writer, hearSave } = openScheduled(scheduler, bytesRefusalList);
        const momentList = [fileViewOf(session.getSnapshot())];
        const savedList: ReturnType<typeof fileViewOf>[] = [];

        session.subscribe(() => momentList.push(fileViewOf(session.getSnapshot())));
        hearSave(() => savedList.push(fileViewOfLastSave(writer)));

        const { askedList } = await askInTurn(session, [...stepList, { request: exportFile, finishFirst: 0 }], scheduler);

        await finishAll(scheduler);

        expect(askedList.filter(({ state }) => state === "running")).toEqual([]);
        expect(savedList).toHaveLength(askedList.filter(({ request }) => request.kind === "export").length);
        for (const saved of savedList) expect(momentList).toContainEqual(saved);
        // The last one was asked for after everything else.
        expect(savedList.at(-1)).toEqual(fileViewOf(session.getSnapshot()));
      }),
    );
  });

  it("waits for the edits and the undo before it, and has what they left", async () => {
    const { session, writer, callList, finishNext } = openHeld();

    ask(session, change(insertText("page-1", "kept")));
    ask(session, change(insertText("page-2", "undone")));
    ask(session, change(insertHighlight("page-1", 70)));
    ask(session, undo);

    const exported = ask(session, exportFile);

    await finishNext();
    await finishNext();

    expect(callList).toEqual(["rebuild page-1", "rebuild page-2", "rebuild page-2"]);

    await finishNext();

    expect(callList).toEqual(["rebuild page-1", "rebuild page-2", "rebuild page-2", "save"]);
    expect(fileViewOfLastSave(writer).pageList).toMatchObject([
      { textList: ["Title", "kept"], highlightXList: [70] },
      { textList: ["Second page"], highlightXList: [] },
      { textList: [], highlightXList: [] },
    ]);

    await finishNext();

    expect(exported.state).toBe("accepted");
  });

  it("does not hold up what is asked for while the file is being made, and the file has none of it", async () => {
    const { session, writer, callList, finishNext } = openHeld();
    const exported = ask(session, exportFile);
    const edit = ask(session, change(insertText("page-1", "later")));
    const highlight = ask(session, change(insertHighlight("page-1", 70)));
    const undone = ask(session, undo);

    await finishNext("rebuild");
    await finishNext("rebuild");

    expect([edit.state, highlight.state, undone.state]).toEqual(["accepted", "accepted", "accepted"]);
    expect(exported.state).toBe("running");
    expect(callList).toEqual(["save", "rebuild page-1", "rebuild page-1"]);
    expect(writer.savedPaintList).toEqual([{}]);

    await finishNext("save");

    expect(exported.state).toBe("accepted");
  });

  it("is given without the edit before it that was refused", async () => {
    const { session, writer, finishNext, refuseNext } = openHeld();

    ask(session, change(insertText("page-1", "refused")));

    const exported = ask(session, exportFile);

    await refuseNext();

    expect(fileViewOfLastSave(writer).pageList[0]).toMatchObject({ textList: ["Title"] });

    await finishNext();

    expect(exported.state).toBe("accepted");
  });

  it("rejects with the writer's own cause, and what is asked for after it still runs", async () => {
    const { session, finishNext, refuseNext } = openHeld();
    const cause = new Error("no memory for the file");
    const refused = ask(session, exportFile);
    const edit = ask(session, change(insertText("page-1", "edited")));
    const exported = ask(session, exportFile);

    await refuseNext(cause);
    await finishNext();
    await finishNext();

    expect([refused.state, edit.state, exported.state]).toEqual(["refused", "accepted", "accepted"]);
    expect(refused.cause).toBe(cause);
  });
});

describe("closing at any time", () => {
  it("ends every request at once except files being made, and calls nothing afterwards", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), editingAndExportArb, bytesRefusalListArb, async (scheduler, stepList, bytesRefusalList) => {
        const { session, outsideCallList, runningSaveCount } = openScheduled(scheduler, bytesRefusalList);
        const { askedList } = await askInTurn(session, stepList, scheduler);

        await microtasksDone();

        const unfinishedList = askedList.filter(({ state }) => state === "running");
        const snapshot = session.getSnapshot();
        const savesBeingMade = runningSaveCount();

        outsideCallList.length = 0;
        session.destroy();
        await microtasksDone();

        const stillRunningList = unfinishedList.filter(({ state }) => state === "running");

        expect(stillRunningList.map(({ request }) => request.kind)).toEqual(Array.from({ length: savesBeingMade }, () => "export"));
        for (const asked of unfinishedList) {
          if (asked.state === "running") continue;

          expect(asked.state).toBe("refused");
          expect(asked.cause).toMatchObject(SESSION_CLOSED);
        }

        // Only now does the writer end what it was doing when the document closed.
        await finishAll(scheduler);

        expect(stillRunningList.map(({ state }) => state)).toEqual(stillRunningList.map(() => "accepted"));
        expect(outsideCallList).toEqual(["close"]);
        expect(session.getSnapshot()).toBe(snapshot);
      }),
    );
  });

  it("rejects the edit the writer never ends, and the edit, the undo, the highlight and the export behind it", async () => {
    const { session, callList } = openHeld();
    const askedList = [
      ask(session, change(insertText("page-1", "running"))),
      ask(session, change(insertText("page-2", "waiting"))),
      ask(session, undo),
      ask(session, change(insertHighlight("page-1"))),
      ask(session, exportFile),
    ];

    await microtasksDone();
    session.destroy();
    await microtasksDone();

    expect(askedList.map(({ state }) => state)).toEqual(askedList.map(() => "refused"));
    for (const { cause } of askedList) {
      expect(cause).toBeInstanceOf(DocumentError);
      expect(cause).toMatchObject(SESSION_CLOSED);
    }
    expect(callList).toEqual(["rebuild page-1", "close"]);
  });

  it("does not put pages back for a change refused after the close", async () => {
    const rollbackFailureList: DocumentError[] = [];
    const { session, callList, finishNext, refuseNext } = openHeld({ onRollbackFailed: (error) => rollbackFailureList.push(error) });

    ask(session, change(insertText("page-1", "rebuilt"), insertText("page-2", "refused")));
    await finishNext();
    session.destroy();
    await refuseNext();

    expect(callList).toEqual(["rebuild page-1", "rebuild page-2", "close"]);
    expect(rollbackFailureList).toEqual([]);
  });

  it("still gives the file that was being made", async () => {
    const { session, finishNext } = openHeld();
    const exported = ask(session, exportFile);

    await microtasksDone();
    session.destroy();
    await microtasksDone();

    expect(exported.state).toBe("running");

    await finishNext();

    expect(exported.state).toBe("accepted");
  });
});

describe("closing from inside a listener", () => {
  it("leaves the listeners after it unheard", async () => {
    const session = openSession(createFakeWriter());
    const heardList: string[] = [];

    session.subscribe(() => {
      heardList.push("first");
      session.destroy();
    });
    session.subscribe(() => heardList.push("second"));
    ask(session, change(insertHighlight("page-1")));
    await microtasksDone();

    expect(heardList).toEqual(["first"]);
  });
});

describe("a closed session", () => {
  async function openThenClose() {
    const held = openHeld();

    await held.make(insertText("page-1", "one"));
    await held.make(insertText("page-1", "two"));
    ask(held.session, undo);
    await held.finishNext();
    held.session.destroy();
    held.callList.length = 0;

    return held;
  }

  it("does nothing on a change, an undo and a redo, and resolves them", async () => {
    const { session, callList } = await openThenClose();
    const snapshot = session.getSnapshot();
    const askedList = [change(insertText("page-1", "late")), change(insertHighlight("page-1")), undo, redo].map((request) => ask(session, request));

    await microtasksDone();

    expect(askedList.map(({ state }) => state)).toEqual(["accepted", "accepted", "accepted", "accepted"]);
    expect(session.getSnapshot()).toBe(snapshot);
    expect(callList).toEqual([]);
  });

  it("refuses to export and to measure text, and closes the writer only once", async () => {
    const { session, callList } = await openThenClose();
    const exported = ask(session, exportFile);

    await microtasksDone();

    expect(exported.state).toBe("refused");
    expect(exported.cause).toMatchObject(SESSION_CLOSED);

    let measureFailure: unknown;

    try {
      session.measureInsertTextWidth("page-1", "late", 12);
    } catch (error) {
      measureFailure = error;
    }

    expect(measureFailure).toMatchObject(SESSION_CLOSED);

    session.destroy();

    expect(callList).toEqual([]);
  });
});

describe("requests that do not overlap", () => {
  it("reach the writer within the call, right after the one before has ended, whatever it was", async () => {
    const writer = refusingWriter();
    const session = openSession(writer);
    const isRebuiltWithin = (call: () => Promise<void>) => {
      const before = writer.renderedPageIdList.length;
      const running = call();

      expect(writer.renderedPageIdList.length).toBe(before + 1);

      return running;
    };
    const insert = (text: string) => session.submitChange(applyList, [insertText("page-1", text)]);

    await isRebuiltWithin(() => insert("one"));
    await isRebuiltWithin(() => insert("two"));
    await isRebuiltWithin(() => session.undo());
    await isRebuiltWithin(() => session.redo());
    await insert(UNSETTABLE).catch(() => undefined);
    await isRebuiltWithin(() => insert("three"));

    const exporting = session.exportBytes();

    expect(writer.savedPaintList).toHaveLength(1);

    await exporting;
    await isRebuiltWithin(() => insert("four"));

    const marking = session.submitChange(applyList, [insertHighlight("page-1", 70)]);

    expect(highlightXListOf(session.getSnapshot(), "page-1")).toEqual([70]);

    await marking;
  });

  it("give objects the same ids and listeners the same number of calls as they always did", async () => {
    const session = openSession(refusingWriter());
    let heardCount = 0;

    session.subscribe(() => {
      heardCount += 1;
    });
    await session.submitChange(applyList, [insertText("page-1", "one")]);
    await session.submitChange(applyList, [insertHighlight("page-1")]);
    await session.submitChange(applyList, [insertText("page-1", UNSETTABLE)]).catch(() => undefined);
    await session.undo();
    await session.submitChange(applyList, [insertHighlight("page-1"), insertText("page-1", "two")]);

    expect(session.getSnapshot().pageById["page-1"]?.objectList.map(({ id }) => id)).toEqual(["highlight-4", TITLE_ID, "text-1", "text-5"]);
    expect(heardCount).toBe(4);
    expect(session.getSnapshot().revision).toBe(4);
  });

  it("use up an id once for an object the core refused together with the rest of its change", async () => {
    const session = openSession(createFakeWriter());
    const refused = ask(session, change(insertHighlight("page-1"), { kind: "set-password", password: "" }));

    await microtasksDone();

    expect(refused.cause).toMatchObject({ fault: { layer: "document", code: "empty-password" } });

    await session.submitChange(applyList, [insertHighlight("page-1")]);

    expect(session.getSnapshot().pageById["page-1"]?.objectList.map(({ id }) => id)).toEqual(["highlight-2", TITLE_ID]);
  });
});
