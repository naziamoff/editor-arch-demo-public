import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createFakeWriter, fakePdfSource, type FakeWriter } from "../testing/fake-writer";
import type { ChangeKind } from "./change-kind";
import { createDocumentSession, type DocumentSession, type DocumentSnapshot } from "./document-session";
import type { DocumentPrimitive, PageTurn } from "./primitive";

/**
 * The history's promises, checked over random runs of changes instead of hand-picked ones: whatever was changed,
 * undoing every step gives back the document it started from, redoing them gives back the last one, and a change the
 * writer refuses leaves no trace.
 */

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };

/** The writer refuses any text holding this, as the real one refuses a glyph no font has. */
const UNSETTABLE = "✗";

/**
 * A change described without ids: which page and which object on it are picked by index when the step runs, so every
 * step lands on something the document has at that moment.
 */
type Step =
  | { kind: "insert-text"; pageIndex: number; text: string; x: number; y: number }
  | { kind: "insert-highlight"; pageIndex: number; x: number; y: number; width: number; height: number }
  | { kind: "edit-text"; pageIndex: number; pick: number; text: string }
  | { kind: "move"; pageIndex: number; pick: number; x: number; y: number }
  | { kind: "resize"; pageIndex: number; pick: number; x: number; y: number; width: number; height: number }
  | { kind: "rotate-mark"; pageIndex: number; pick: number; rotation: number }
  | { kind: "recolor-highlight"; pageIndex: number; pick: number; color: string }
  | { kind: "remove"; pageIndex: number; pick: number }
  | { kind: "rotate-page"; pageIndex: number; turn: PageTurn }
  | { kind: "remove-page"; pageIndex: number }
  | { kind: "order-pages"; seed: number }
  | { kind: "set-password"; password: string | null };

const pageIndexArb = fc.nat({ max: 3 });
const pickArb = fc.nat({ max: 9 });
const coordArb = fc.integer({ min: 0, max: 400 });
const sizeArb = fc.integer({ min: 1, max: 200 });
// Two times in three plain words, otherwise one the writer cannot set: refusals have to come up often.
const textArb = fc.oneof(
  { weight: 2, arbitrary: fc.stringMatching(/^[a-z ]{1,12}$/) },
  { weight: 1, arbitrary: fc.constant(`no ${UNSETTABLE} glyph`) },
);

/**
 * A generator for each kind of primitive the core takes. Keyed by `DocumentPrimitive["kind"]`, so a new primitive
 * does not compile here until it has a step of its own, and the random runs cover it from the start.
 */
const stepArbByPrimitiveKind = {
  "insert-text-object": fc.record({ kind: fc.constant("insert-text"), pageIndex: pageIndexArb, text: textArb, x: coordArb, y: coordArb }),
  "insert-mark-object": fc.record({
    kind: fc.constant("insert-highlight"),
    pageIndex: pageIndexArb,
    x: coordArb,
    y: coordArb,
    width: sizeArb,
    height: sizeArb,
  }),
  "edit-text-object": fc.record({ kind: fc.constant("edit-text"), pageIndex: pageIndexArb, pick: pickArb, text: textArb }),
  "move-object": fc.record({ kind: fc.constant("move"), pageIndex: pageIndexArb, pick: pickArb, x: coordArb, y: coordArb }),
  "resize-mark-object": fc.record({
    kind: fc.constant("resize"),
    pageIndex: pageIndexArb,
    pick: pickArb,
    x: coordArb,
    y: coordArb,
    width: sizeArb,
    height: sizeArb,
  }),
  "rotate-mark-object": fc.record({ kind: fc.constant("rotate-mark"), pageIndex: pageIndexArb, pick: pickArb, rotation: fc.integer({ min: -720, max: 720 }) }),
  "patch-mark-object": fc.record({
    kind: fc.constant("recolor-highlight"),
    pageIndex: pageIndexArb,
    pick: pickArb,
    color: fc.constantFrom("#ffff00", "#00ff00", "#ff00ff"),
  }),
  "remove-object": fc.record({ kind: fc.constant("remove"), pageIndex: pageIndexArb, pick: pickArb }),
  "rotate-page": fc.record({ kind: fc.constant("rotate-page"), pageIndex: pageIndexArb, turn: fc.constantFrom<PageTurn>(0, 90, 180, 270) }),
  "remove-page": fc.record({ kind: fc.constant("remove-page"), pageIndex: pageIndexArb }),
  "order-pages": fc.record({ kind: fc.constant("order-pages"), seed: fc.nat() }),
  "set-password": fc.record({ kind: fc.constant("set-password"), password: fc.option<string>(fc.stringMatching(/^[a-z]{0,6}$/)) }),
} satisfies Record<DocumentPrimitive["kind"], fc.Arbitrary<Step>>;

const stepArb: fc.Arbitrary<Step> = fc.oneof(...Object.values(stepArbByPrimitiveKind));

/** The primitive a step stands for in the document as it is now; null when there is nothing for it to act on. */
function toPrimitive(step: Step, snapshot: DocumentSnapshot): DocumentPrimitive | null {
  if (step.kind === "set-password") return { kind: "set-password", password: step.password };

  const { pageIdList } = snapshot;

  if (step.kind === "order-pages") {
    // A rotation of the list by `seed`: always the same pages, in another order when there are two or more.
    const shift = step.seed % pageIdList.length;

    return { kind: "order-pages", pageIdList: [...pageIdList.slice(shift), ...pageIdList.slice(0, shift)] };
  }

  const pageId = pageIdList[step.pageIndex % pageIdList.length];

  if (pageId === undefined) return null;

  switch (step.kind) {
    case "insert-text":
      return { kind: "insert-text-object", pageId, position: { x: step.x, y: step.y }, text: step.text, fontSize: 12 };
    case "insert-highlight":
      return {
        kind: "insert-mark-object",
        pageId,
        mark: { type: "highlight", position: { x: step.x, y: step.y }, width: step.width, height: step.height, color: "#ffff00" },
      };
    case "rotate-page":
      return { kind: "rotate-page", pageId, turn: step.turn };
    case "remove-page":
      return { kind: "remove-page", pageId };
  }

  const objectList = snapshot.pageById[pageId]?.objectList ?? [];
  const textList = objectList.filter((pageObject) => pageObject.type === "text");
  const markList = objectList.filter((pageObject) => pageObject.type !== "text");
  const pickFrom = (list: typeof objectList) => list[step.pick % Math.max(1, list.length)];

  switch (step.kind) {
    case "edit-text": {
      const text = pickFrom(textList);

      return text === undefined ? null : { kind: "edit-text-object", pageId, objectId: text.id, text: step.text };
    }
    case "move": {
      const target = pickFrom(objectList);

      return target === undefined ? null : { kind: "move-object", pageId, objectId: target.id, position: { x: step.x, y: step.y } };
    }
    case "resize": {
      const mark = pickFrom(markList);
      const frame = { position: { x: step.x, y: step.y }, width: step.width, height: step.height };

      return mark === undefined ? null : { kind: "resize-mark-object", pageId, objectId: mark.id, frame };
    }
    case "rotate-mark": {
      const mark = pickFrom(markList);

      return mark === undefined ? null : { kind: "rotate-mark-object", pageId, objectId: mark.id, rotation: step.rotation };
    }
    case "recolor-highlight": {
      const highlight = pickFrom(markList.filter((mark) => mark.type === "highlight"));

      return highlight === undefined
        ? null
        : { kind: "patch-mark-object", pageId, objectId: highlight.id, markType: "highlight", patch: { color: step.color } };
    }
    case "remove": {
      const target = pickFrom(objectList);

      return target === undefined ? null : { kind: "remove-object", pageId, objectId: target.id };
    }
  }
}

/** What a reader of the document sees: its pages in order and what lies on each. Counters that only grow are left out. */
function documentView(snapshot: DocumentSnapshot) {
  return {
    pageIdList: snapshot.pageIdList,
    pageList: snapshot.pageIdList.map((pageId) => {
      const { contentRevision: _contentRevision, ...page } = snapshot.pageById[pageId] ?? {};

      return page;
    }),
    asksForPassword: snapshot.asksForPassword,
  };
}

/** One change: up to three steps the session takes as a single undoable step, so it may touch several pages at once. */
const changeArb = fc.array(stepArb, { minLength: 1, maxLength: 3 });
const changeListArb = fc.array(changeArb, { maxLength: 12 });

function openSession() {
  const writer = createFakeWriter({ refuse: (_pageId, textList) => textList.some((text) => text.text.includes(UNSETTABLE)) });
  const session = createDocumentSession({ writer, source: fakePdfSource([["Title", "Body"], ["Second page"], []]) });

  return { writer, session };
}

/** The primitives a change stands for now; steps with nothing to act on drop out. */
function toPrimitiveList(change: readonly Step[], snapshot: DocumentSnapshot): DocumentPrimitive[] {
  return change.flatMap((step) => toPrimitive(step, snapshot) ?? []);
}

/** Submits the change; true when the session took it, false when it refused. */
async function tryChange(session: DocumentSession, primitiveList: DocumentPrimitive[]): Promise<boolean> {
  return session.submitChange(applyList, primitiveList).then(
    () => true,
    () => false,
  );
}

/** Text as the writer last set it on each page it rebuilt, blank runs left out as the document leaves them out. */
function writerTextOf(writer: FakeWriter, snapshot: DocumentSnapshot) {
  return snapshot.pageIdList.flatMap((pageId) => {
    const textList = writer.renderedTextByPageId.get(pageId);

    if (textList === undefined) return [];

    return [[pageId, textList.filter((text) => text.text.trim().length > 0).map(({ text, position }) => ({ text, position }))]];
  });
}

/** Text the document shows on the same pages. */
function documentTextOf(writer: FakeWriter, snapshot: DocumentSnapshot) {
  return snapshot.pageIdList.flatMap((pageId) => {
    if (!writer.renderedTextByPageId.has(pageId)) return [];

    const objectList = snapshot.pageById[pageId]?.objectList ?? [];

    return [[pageId, objectList.flatMap((pageObject) => (pageObject.type === "text" ? [{ text: pageObject.text, position: pageObject.position }] : []))]];
  });
}

describe("random steps", () => {
  it("each generator makes steps that become the primitive it is filed under", async () => {
    // Every page holds text and a highlight, so every step finds something to act on.
    const { session } = openSession();

    for (const pageId of session.getSnapshot().pageIdList) {
      await session.submitChange(applyList, [
        { kind: "insert-text-object", pageId, position: { x: 10, y: 10 }, text: "text", fontSize: 12 },
        { kind: "insert-mark-object", pageId, mark: { type: "highlight", position: { x: 20, y: 20 }, width: 30, height: 10, color: "#ffff00" } },
      ]);
    }

    const snapshot = session.getSnapshot();

    for (const [primitiveKind, arbitrary] of Object.entries(stepArbByPrimitiveKind)) {
      await fc.assert(
        fc.property(arbitrary, (step) => {
          expect(toPrimitive(step, snapshot)?.kind).toBe(primitiveKind);
        }),
        { numRuns: 20 },
      );
    }
  });
});

describe("history over random changes", () => {
  it("undoing every accepted change gives back the opened document, and redoing them the last one", async () => {
    await fc.assert(
      fc.asyncProperty(changeListArb, async (changeList) => {
        const { session } = openSession();
        const opened = documentView(session.getSnapshot());
        let acceptedCount = 0;

        for (const change of changeList) {
          const primitiveList = toPrimitiveList(change, session.getSnapshot());

          if (primitiveList.length > 0 && (await tryChange(session, primitiveList))) acceptedCount += 1;
        }

        const last = documentView(session.getSnapshot());

        for (let i = 0; i < acceptedCount; i++) await session.undo();

        expect(documentView(session.getSnapshot())).toEqual(opened);
        expect(session.getSnapshot().canUndo).toBe(false);

        for (let i = 0; i < acceptedCount; i++) await session.redo();

        expect(documentView(session.getSnapshot())).toEqual(last);
        expect(session.getSnapshot().canRedo).toBe(false);
      }),
    );
  });

  it("a refused change leaves the document and its history as they were", async () => {
    await fc.assert(
      fc.asyncProperty(changeListArb, async (changeList) => {
        const { session } = openSession();

        for (const change of changeList) {
          const before = session.getSnapshot();
          const primitiveList = toPrimitiveList(change, before);

          if (primitiveList.length === 0 || (await tryChange(session, primitiveList))) continue;

          const after = session.getSnapshot();

          expect(documentView(after)).toEqual(documentView(before));
          expect({ canUndo: after.canUndo, canRedo: after.canRedo }).toEqual({ canUndo: before.canUndo, canRedo: before.canRedo });
        }
      }),
    );
  });

  it("undo and redo mixed with changes follow a plain stack model, and page operations land in order", async () => {
    type Action = { kind: "change"; change: Step[] } | { kind: "undo" } | { kind: "redo" };
    type View = ReturnType<typeof documentView>;

    const actionArb: fc.Arbitrary<Action> = fc.oneof(
      { weight: 3, arbitrary: changeArb.map((change): Action => ({ kind: "change", change })) },
      { weight: 1, arbitrary: fc.constant<Action>({ kind: "undo" }) },
      { weight: 1, arbitrary: fc.constant<Action>({ kind: "redo" }) },
    );

    /** The page list the change should leave: the page primitives applied, in order, to the list before it. */
    const expectedPageIdList = (before: readonly string[], primitiveList: readonly DocumentPrimitive[]) =>
      primitiveList.reduce<readonly string[]>((pageIdList, primitive) => {
        if (primitive.kind === "order-pages") return primitive.pageIdList;
        if (primitive.kind === "remove-page") return pageIdList.filter((pageId) => pageId !== primitive.pageId);

        return pageIdList;
      }, before);

    await fc.assert(
      fc.asyncProperty(fc.array(actionArb, { maxLength: 20 }), async (actionList) => {
        const { session } = openSession();
        const undoModel: View[] = [];
        const redoModel: View[] = [];
        let current = documentView(session.getSnapshot());

        for (const action of actionList) {
          if (action.kind === "change") {
            const before = session.getSnapshot();
            const primitiveList = toPrimitiveList(action.change, before);

            if (primitiveList.length === 0 || !(await tryChange(session, primitiveList))) continue;

            expect(session.getSnapshot().pageIdList).toEqual(expectedPageIdList(before.pageIdList, primitiveList));
            undoModel.push(current);
            redoModel.length = 0;
            current = documentView(session.getSnapshot());
          } else {
            const [from, to] = action.kind === "undo" ? [undoModel, redoModel] : [redoModel, undoModel];
            const target = from.pop();

            await (action.kind === "undo" ? session.undo() : session.redo());

            if (target !== undefined) {
              to.push(current);
              current = target;
            }

            expect(documentView(session.getSnapshot())).toEqual(current);
          }

          expect({ canUndo: session.getSnapshot().canUndo, canRedo: session.getSnapshot().canRedo }).toEqual({
            canUndo: undoModel.length > 0,
            canRedo: redoModel.length > 0,
          });
        }
      }),
    );
  });

  it("the writer's pages always hold the text the document shows, through changes, refusals, undo and redo", async () => {
    await fc.assert(
      fc.asyncProperty(changeListArb, fc.nat({ max: 12 }), async (changeList, undoCount) => {
        const { writer, session } = openSession();
        const expectInLine = () => expect(writerTextOf(writer, session.getSnapshot())).toEqual(documentTextOf(writer, session.getSnapshot()));

        for (const change of changeList) {
          const primitiveList = toPrimitiveList(change, session.getSnapshot());

          if (primitiveList.length > 0) await tryChange(session, primitiveList);
          expectInLine();
        }

        for (let i = 0; i < undoCount; i++) {
          await session.undo();
          expectInLine();
        }

        for (let i = 0; i < undoCount; i++) {
          await session.redo();
          expectInLine();
        }
      }),
    );
  });
});
