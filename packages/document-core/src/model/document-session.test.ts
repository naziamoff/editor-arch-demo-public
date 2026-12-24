import { describe, expect, it } from "vitest";
import { createFakeWriter, fakePdfSource, type FakeWriterOptions } from "../testing/fake-writer";
import type { ChangeKind } from "./change-kind";
import { createDocumentSession, type DocumentSession, type DocumentSessionAdapters } from "./document-session";
import type { DocumentPrimitive } from "./primitive";

const applyList: ChangeKind<DocumentPrimitive[]> = { type: "apply-list", toPrimitiveList: (primitiveList) => primitiveList };

function insertText(pageId: string, text: string): DocumentPrimitive {
  return { kind: "insert-text-object", pageId, position: { x: 10, y: 20 }, text, fontSize: 14 };
}

function insertHighlight(pageId: string): DocumentPrimitive {
  return {
    kind: "insert-mark-object",
    pageId,
    mark: { type: "highlight", position: { x: 0, y: 0 }, width: 10, height: 10, color: "#ffff00" },
  };
}

function insertTextField(pageId: string, ordinal: number, name = "", required = false): DocumentPrimitive {
  return {
    kind: "insert-mark-object",
    pageId,
    mark: { type: "form-field", fieldKind: "text", position: { x: 40, y: 60 }, width: 150, height: 21, ordinal, name, required, fontSize: null, hint: "", multiline: false, radioGroup: null, optionList: [], dateFormat: null, value: "", checked: false, signature: null },
  };
}

function insertRadio(pageId: string, ordinal: number, radioGroup: number, name = "", required = false): DocumentPrimitive {
  return {
    kind: "insert-mark-object",
    pageId,
    mark: { type: "form-field", fieldKind: "radio", position: { x: 40, y: 60 }, width: 14, height: 14, ordinal, name, required, fontSize: null, hint: "", multiline: false, radioGroup, optionList: [], dateFormat: null, value: "", checked: false, signature: null },
  };
}

function openSession(
  textByPage?: string[][],
  writerOptions?: FakeWriterOptions,
  adapters?: Pick<DocumentSessionAdapters, "onBytesChange" | "onRollbackFailed">,
) {
  const writer = createFakeWriter(writerOptions);
  const session = createDocumentSession({ writer, source: fakePdfSource(textByPage), ...adapters });

  return { writer, session };
}

function readTextList(session: DocumentSession, pageId: string): string[] {
  const objectList = session.getSnapshot().pageById[pageId]?.objectList ?? [];

  return objectList.flatMap((pageObject) => (pageObject.type === "text" ? [pageObject.text] : []));
}

function readIdList(session: DocumentSession, pageId: string): string[] {
  return session.getSnapshot().pageById[pageId]?.objectList.map((pageObject) => pageObject.id) ?? [];
}

describe("changes and history", () => {
  it("starts from the file's own text", () => {
    const { session } = openSession([["Title", "Body"], []]);

    expect(readTextList(session, "page-1")).toEqual(["Title", "Body"]);
    expect(session.getSnapshot().pageById["page-1"]?.sessionAddedIdSet.size).toBe(0);
  });

  it("adds the object to the page and allows undo after a change", async () => {
    const { session } = openSession();

    await session.submitChange(applyList, [insertText("page-2", "Hello")]);

    expect(readTextList(session, "page-2")).toEqual(["Hello"]);
    expect(session.getSnapshot().canUndo).toBe(true);
  });

  it("returns the page to its previous state on undo and restores it on redo", async () => {
    const { session } = openSession();

    await session.submitChange(applyList, [insertText("page-1", "Hello")]);
    await session.undo();

    expect(session.getSnapshot().pageById["page-1"]?.objectList).toEqual([]);
    expect(session.getSnapshot().canRedo).toBe(true);

    await session.redo();

    expect(readTextList(session, "page-1")).toEqual(["Hello"]);
  });

  it("brings back a removed object with the same id on undo, file text and marks alike", async () => {
    const { session } = openSession([["Title"]]);

    await session.submitChange(applyList, [insertHighlight("page-1")]);
    const idList = readIdList(session, "page-1");

    await session.submitChange(
      applyList,
      idList.map((objectId) => ({ kind: "remove-object", pageId: "page-1", objectId })),
    );

    expect(readIdList(session, "page-1")).toEqual([]);

    await session.undo();

    expect(readIdList(session, "page-1")).toEqual(idList);
  });

  it("never gives a new object the id of one undone", async () => {
    const { session } = openSession();

    await session.submitChange(applyList, [insertText("page-1", "First")]);
    const [firstId] = readIdList(session, "page-1");

    await session.undo();
    await session.submitChange(applyList, [insertText("page-1", "Second")]);

    expect(readIdList(session, "page-1")).not.toContain(firstId);
  });

  it("refuses a primitive for an object that is not there before the writer is asked anything", async () => {
    const { session, writer } = openSession();

    await expect(
      session.submitChange(applyList, [{ kind: "remove-object", pageId: "page-1", objectId: "nope" }]),
    ).rejects.toThrow(/no object nope/);
    expect(writer.renderedPageIdList).toEqual([]);
    expect(session.getSnapshot().canUndo).toBe(false);
  });
});

describe("what the writer is asked", () => {
  it("asks the writer to show exactly the page's text: a removed file run is left out, added text has no source", async () => {
    const { session, writer } = openSession([["Keep", "Drop"]]);
    const dropId = readIdList(session, "page-1")[1] ?? "";

    await session.submitChange(applyList, [
      { kind: "remove-object", pageId: "page-1", objectId: dropId },
      insertText("page-1", "Added"),
    ]);

    expect(writer.renderedTextByPageId.get("page-1")).toMatchObject([
      { sourceIndex: 0, text: "Keep" },
      { sourceIndex: null, text: "Added" },
    ]);
  });

  it("rebuilds only the pages whose text changed, once per change", async () => {
    const { session, writer } = openSession();

    await session.submitChange(applyList, [insertText("page-2", "A"), insertText("page-2", "B"), insertHighlight("page-3")]);

    expect(writer.renderedPageIdList).toEqual(["page-2"]);
  });

  it("keeps marks in the core: a mark-only change, its removal and undo never reach the writer", async () => {
    const { session, writer } = openSession();

    await session.submitChange(applyList, [insertHighlight("page-1")]);
    const [markId] = readIdList(session, "page-1");

    expect(session.getSnapshot().pageById["page-1"]?.boundsById[markId ?? ""]).toEqual({ width: 10, height: 10 });

    await session.submitChange(applyList, [{ kind: "remove-object", pageId: "page-1", objectId: markId ?? "" }]);
    await session.undo();
    await session.undo();

    expect(writer.renderedPageIdList).toEqual([]);
  });

  it("lists marks under text, as the page paints them", async () => {
    const { session } = openSession();

    await session.submitChange(applyList, [insertText("page-1", "Hello"), insertHighlight("page-1")]);

    expect(session.getSnapshot().pageById["page-1"]?.objectList.map((pageObject) => pageObject.type)).toEqual([
      "highlight",
      "text",
    ]);
  });

  it("hands the writer the marks as paint on export, and an undone mark is no longer painted", async () => {
    const { session, writer } = openSession();

    await session.submitChange(applyList, [insertHighlight("page-2")]);
    await session.exportBytes();
    await session.undo();
    await session.exportBytes();

    expect(writer.savedPaintList).toEqual([
      { "page-2": [{ kind: "fill-rect", x: 0, y: 0, width: 10, height: 10, color: { r: 1, g: 1, b: 0 }, opacity: 0.45 }] },
      {},
    ]);
  });

  it("hands the writer the form fields on export, painted by nobody and named once across the file", async () => {
    const { session, writer } = openSession();

    await session.submitChange(applyList, [
      insertTextField("page-1", 1, "Company"),
      insertTextField("page-1", 2),
      insertTextField("page-3", 3, "Company"),
    ]);
    await session.exportBytes();

    expect(writer.savedPaintList).toEqual([{ "page-1": [], "page-3": [] }]);
    expect(writer.savedFormFieldsList).toEqual([
      {
        "page-1": [
          { kind: "text", name: "Company", x: 40, y: 60, width: 150, height: 21, required: false, fontSize: null, hint: "", multiline: false, value: "" },
          { kind: "text", name: "Text 2", x: 40, y: 60, width: 150, height: 21, required: false, fontSize: null, hint: "", multiline: false, value: "" },
        ],
        "page-3": [{ kind: "text", name: "Company 2", x: 40, y: 60, width: 150, height: 21, required: false, fontSize: null, hint: "", multiline: false, value: "" }],
      },
    ]);
  });

  it("gives the buttons of a radio group one name, options told apart, and Required when any button has it", async () => {
    const { session, writer } = openSession();

    await session.submitChange(applyList, [
      insertTextField("page-1", 1, "Group 1"),
      insertRadio("page-1", 1, 1, "Yes"),
      insertRadio("page-1", 2, 1, "Yes", true),
      insertRadio("page-2", 3, 2),
    ]);
    await session.exportBytes();

    const radio = (name: string, option: string, required: boolean) => ({ kind: "radio", name, option, x: 40, y: 60, width: 14, height: 14, required, hint: "", checked: false });

    expect(writer.savedFormFieldsList).toEqual([
      {
        "page-1": [
          { kind: "text", name: "Group 1", x: 40, y: 60, width: 150, height: 21, required: false, fontSize: null, hint: "", multiline: false, value: "" },
          radio("Group 1 2", "Yes", true),
          radio("Group 1 2", "Yes 2", true),
        ],
        "page-2": [radio("Group 2", "Radio 3", false)],
      },
    ]);
  });

  it("makes a radio group Required only for its own buttons, not for another field of the same name", async () => {
    const { session, writer } = openSession();
    await session.submitChange(applyList, [insertTextField("page-1", 1, "Group 1", true), insertRadio("page-1", 1, 1)]);
    await session.exportBytes();

    expect(writer.savedFormFieldsList[0]?.["page-1"]?.map(({ kind, required }) => ({ kind, required }))).toEqual([
      { kind: "text", required: true },
      { kind: "radio", required: false },
    ]);
  });
});

describe("password", () => {
  const setPassword = (password: string | null): DocumentPrimitive[] => [{ kind: "set-password", password }];

  it("opens with none, and locks the export with the one set, as one step of the history", async () => {
    const { session, writer } = openSession();

    await session.exportBytes();
    await session.submitChange(applyList, setPassword("open sesame"));
    await session.exportBytes();

    expect(writer.savedPasswordList).toEqual([null, "open sesame"]);
    expect(session.getSnapshot()).toMatchObject({ asksForPassword: true, canUndo: true });
  });

  it("changes and takes it off as steps of their own, and undo puts back the one before", async () => {
    const { session, writer } = openSession();

    await session.submitChange(applyList, setPassword("first"));
    await session.submitChange(applyList, setPassword("second"));
    await session.submitChange(applyList, setPassword(null));
    expect(session.getSnapshot().asksForPassword).toBe(false);

    await session.undo();
    await session.exportBytes();

    expect(writer.savedPasswordList).toEqual(["second"]);
    expect(session.getSnapshot().asksForPassword).toBe(true);
  });

  it("starts with the password the file opened with, so the export is locked again", async () => {
    const writer = createFakeWriter();
    const session = createDocumentSession({ writer, source: fakePdfSource(), openedWithPassword: "from the file" });

    await session.exportBytes();

    expect(writer.savedPasswordList).toEqual(["from the file"]);
    expect(session.getSnapshot()).toMatchObject({ asksForPassword: true, canUndo: false });
  });

  it("refuses an empty password and keeps the one the file has", async () => {
    const { session, writer } = openSession();

    await session.submitChange(applyList, setPassword("first"));
    await expect(session.submitChange(applyList, setPassword(""))).rejects.toMatchObject({ fault: { code: "empty-password" } });
    await session.exportBytes();

    expect(writer.savedPasswordList).toEqual(["first"]);
  });

  it("leaves the pages as they were: no page is rebuilt and none of their subscribers hears of it", async () => {
    const { session, writer } = openSession([["Title"]]);
    const pageBefore = session.getSnapshot().pageById["page-1"];

    await session.submitChange(applyList, setPassword("open sesame"));

    expect(writer.renderedPageIdList).toEqual([]);
    expect(session.getSnapshot().pageById["page-1"]).toBe(pageBefore);
  });
});

describe("when the writer refuses", () => {
  const refuseCyrillic: FakeWriterOptions = {
    refuse: (_pageId, textList) => textList.some((text) => /\p{Script=Cyrillic}/u.test(text.text)),
  };

  it("puts back the pages already rebuilt and leaves the document and its history as they were", async () => {
    const { session, writer } = openSession([["Title"], []], refuseCyrillic);
    const snapshotBefore = session.getSnapshot();
    const titleId = readIdList(session, "page-1")[0] ?? "";

    await expect(
      session.submitChange(applyList, [
        { kind: "edit-text-object", pageId: "page-1", objectId: titleId, text: "Changed" },
        insertText("page-2", "Привіт"),
      ]),
    ).rejects.toMatchObject({
      fault: { layer: "document", code: "page-rebuild-failed", facts: { pageIndex: 1 } },
      cause: { fault: { layer: "engine", code: "no-glyph" } },
    });

    expect(session.getSnapshot()).toBe(snapshotBefore);
    expect(writer.renderedTextByPageId.get("page-1")).toMatchObject([{ sourceIndex: 0, text: "Title" }]);
  });

  it("refuses the whole change when the new bytes cannot be handed on, history included", async () => {
    const readerError = new Error("pdfjs could not reopen the file");
    const { session, writer } = openSession([["Title"]], undefined, {
      onBytesChange: () => Promise.reject(readerError),
    });
    const snapshotBefore = session.getSnapshot();

    await expect(session.submitChange(applyList, [insertText("page-1", "Hello")])).rejects.toMatchObject({
      fault: { code: "bytes-refresh-failed" },
      cause: readerError,
    });

    expect(session.getSnapshot()).toBe(snapshotBefore);
    expect(session.getSnapshot().canUndo).toBe(false);
    expect(writer.renderedTextByPageId.get("page-1")).toMatchObject([{ sourceIndex: 0, text: "Title" }]);
  });

  it("tells onRollbackFailed when the pages cannot be put back, and still rejects with the change's own cause", async () => {
    const rollbackFailureList: unknown[] = [];
    let isRollingBack = false;
    const { session } = openSession(
      [["Title"], []],
      // Page 2 refuses the change; page 1 then refuses to go back.
      { refuse: (pageId) => pageId === "page-2" || (isRollingBack && pageId === "page-1") },
      { onRollbackFailed: (error) => rollbackFailureList.push(error) },
    );
    const titleId = readIdList(session, "page-1")[0] ?? "";
    const change = session.submitChange(applyList, [
      { kind: "edit-text-object", pageId: "page-1", objectId: titleId, text: "Changed" },
      insertText("page-2", "Hello"),
    ]);

    isRollingBack = true;

    await expect(change).rejects.toMatchObject({ fault: { code: "page-rebuild-failed", facts: { pageIndex: 1 } } });
    expect(rollbackFailureList).toMatchObject([{ fault: { code: "rollback-failed", facts: { pageCount: 1 } } }]);
  });

  it("keeps an undo it could not do, so it can be tried again", async () => {
    let refuse = false;
    const { session } = openSession([["Title"]], { refuse: () => refuse });

    await session.submitChange(applyList, [insertText("page-1", "Hello")]);
    refuse = true;

    await expect(session.undo()).rejects.toThrow();
    expect(session.getSnapshot().canUndo).toBe(true);
    expect(readTextList(session, "page-1")).toEqual(["Title", "Hello"]);

    refuse = false;
    await session.undo();

    expect(readTextList(session, "page-1")).toEqual(["Title"]);
  });
});

describe("snapshot", () => {
  it("keeps untouched pages as the same objects so their subscribers do not re-render", async () => {
    const { session } = openSession();
    const snapshotBefore = session.getSnapshot();

    await session.submitChange(applyList, [insertText("page-2", "Hello")]);

    const snapshotAfter = session.getSnapshot();

    expect(snapshotAfter.pageById["page-1"]).toBe(snapshotBefore.pageById["page-1"]);
    expect(snapshotAfter.pageById["page-2"]).not.toBe(snapshotBefore.pageById["page-2"]);
    expect(snapshotAfter.pageIdList).toBe(snapshotBefore.pageIdList);
  });

  it("counts every change, undo and redo in its revision", async () => {
    const { session } = openSession();

    expect(session.getSnapshot().revision).toBe(0);
    await session.submitChange(applyList, [insertText("page-1", "Hello")]);
    expect(session.getSnapshot().revision).toBe(1);
    await session.undo();
    expect(session.getSnapshot().revision).toBe(2);
    await session.redo();
    expect(session.getSnapshot().revision).toBe(3);
  });

  it("stops telling a subscriber once it unsubscribes, and everyone once the session is destroyed", async () => {
    const writer = createFakeWriter();
    let closeCount = 0;
    const session = createDocumentSession({ writer: { ...writer, close: () => (closeCount += 1) }, source: fakePdfSource() });
    const heardList: string[] = [];
    const unsubscribe = session.subscribe(() => heardList.push("first"));

    session.subscribe(() => heardList.push("second"));
    await session.submitChange(applyList, [insertText("page-1", "One")]);
    unsubscribe();
    await session.submitChange(applyList, [insertText("page-1", "Two")]);

    expect(heardList).toEqual(["first", "second", "second"]);

    session.destroy();
    await session.submitChange(applyList, [insertText("page-1", "Three")]);

    expect(heardList).toEqual(["first", "second", "second"]);
    expect(closeCount).toBe(1);
  });

  it("measures text to be added with the writer, at the given size", () => {
    const { session, writer } = openSession();

    expect(session.measureInsertTextWidth("page-1", "Hello", 12)).toBe(
      writer.measureText("page-1", { sourceIndex: null, text: "Hello", fontSize: 12, position: { x: 0, y: 0 } }).width,
    );
    expect(session.measureInsertTextWidth("page-1", "Hello", 12)).toBeGreaterThan(0);
  });

  it("notifies subscribers once per change", async () => {
    const { session } = openSession();
    let notificationCount = 0;

    session.subscribe(() => {
      notificationCount += 1;
    });
    await session.submitChange(applyList, [insertText("page-1", "Hello"), insertText("page-1", "World")]);

    expect(notificationCount).toBe(1);
  });

  it("marks text added in the editor as such, but not the file's own", async () => {
    const { session } = openSession([["Title"]]);

    await session.submitChange(applyList, [insertText("page-1", "Hello")]);

    const page = session.getSnapshot().pageById["page-1"];
    const [titleId, helloId] = readIdList(session, "page-1");

    expect(page?.sessionAddedIdSet.has(helloId ?? "")).toBe(true);
    expect(page?.sessionAddedIdSet.has(titleId ?? "")).toBe(false);
  });

  it("hides text edited down to nothing, and shows it again on undo", async () => {
    const { session } = openSession([["Title"]]);
    const titleId = readIdList(session, "page-1")[0] ?? "";

    await session.submitChange(applyList, [{ kind: "edit-text-object", pageId: "page-1", objectId: titleId, text: " " }]);

    expect(readIdList(session, "page-1")).toEqual([]);

    await session.undo();

    expect(readTextList(session, "page-1")).toEqual(["Title"]);
  });

  it("hands over the new bytes before notifying subscribers, so they never read stale ones", async () => {
    const eventList: string[] = [];
    const session = createDocumentSession({
      writer: createFakeWriter(),
      source: fakePdfSource(),
      onBytesChange: async () => {
        await Promise.resolve();
        eventList.push("bytes-synced");
      },
    });

    session.subscribe(() => eventList.push("published"));
    await session.submitChange(applyList, [insertText("page-1", "Hello")]);
    await session.undo();

    expect(eventList).toEqual(["bytes-synced", "published", "bytes-synced", "published"]);
  });

  it("does not hand over bytes for changes that leave them untouched", async () => {
    let syncCount = 0;
    const session = createDocumentSession({
      writer: createFakeWriter(),
      source: fakePdfSource(),
      onBytesChange: () => {
        syncCount += 1;
      },
    });

    await session.submitChange(applyList, [insertHighlight("page-1")]);
    await session.undo();

    expect(syncCount).toBe(0);
  });

  it("bumps contentRevision only on pages whose PDF bytes changed", async () => {
    const { session } = openSession();
    const readContentRevision = (pageId: string) => session.getSnapshot().pageById[pageId]?.contentRevision;

    await session.submitChange(applyList, [insertText("page-2", "Hello")]);

    expect([readContentRevision("page-1"), readContentRevision("page-2")]).toEqual([0, 1]);

    await session.submitChange(applyList, [insertHighlight("page-2")]);

    expect(readContentRevision("page-2")).toBe(1);

    await session.undo();
    await session.undo();

    expect([readContentRevision("page-1"), readContentRevision("page-2")]).toEqual([0, 2]);
  });
});

describe("pages", () => {
  const rotate = (pageId: string, turn: 0 | 90 | 180 | 270): DocumentPrimitive => ({ kind: "rotate-page", pageId, turn });
  const remove = (pageId: string): DocumentPrimitive => ({ kind: "remove-page", pageId });
  const order = (pageIdList: string[]): DocumentPrimitive => ({ kind: "order-pages", pageIdList });

  it("starts each page with the turn the file gives it", () => {
    const source = fakePdfSource([[], []]);
    const turnedPage = source.pageList[1];

    if (turnedPage !== undefined) turnedPage.turn = 90;

    const session = createDocumentSession({ writer: createFakeWriter(), source });

    expect(session.getSnapshot().pageById["page-1"]?.turn).toBe(0);
    expect(session.getSnapshot().pageById["page-2"]?.turn).toBe(90);
  });

  it("turns a page, keeping its box and what lies on it, and undo turns it back", async () => {
    const { session } = openSession([["Title"], []]);

    await session.submitChange(applyList, [insertHighlight("page-1")]);
    await session.submitChange(applyList, [rotate("page-1", 90)]);

    expect(session.getSnapshot().pageById["page-1"]).toMatchObject({ turn: 90, width: 420, height: 594 });
    expect(readIdList(session, "page-1")).toEqual(["highlight-1", "pdf-text-1-0"]);

    await session.undo();

    expect(session.getSnapshot().pageById["page-1"]?.turn).toBe(0);
  });

  it("removes a page from the document, brings it back in its place on undo, and never asks the writer to rebuild it", async () => {
    const { session, writer } = openSession([["One"], ["Two"], ["Three"]]);

    await session.submitChange(applyList, [insertText("page-2", "Note")]);
    writer.renderedPageIdList.length = 0;

    await session.submitChange(applyList, [remove("page-2")]);

    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-3"]);

    await session.undo();

    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-2", "page-3"]);
    expect(readTextList(session, "page-2")).toEqual(["Two", "Note"]);
    expect(writer.renderedPageIdList).toEqual([]);
  });

  it("refuses to remove the last page, and leaves the document as it was", async () => {
    const { session } = openSession([["One"], ["Two"]]);

    await expect(session.submitChange(applyList, [remove("page-1"), remove("page-2")])).rejects.toMatchObject({
      fault: { layer: "document", code: "last-page" },
    });
    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-2"]);
    expect(session.getSnapshot().canUndo).toBe(false);
  });

  it("refuses a change on a removed page as on one the document never had", async () => {
    const { session } = openSession([[], []]);

    await session.submitChange(applyList, [remove("page-1")]);

    await expect(session.submitChange(applyList, [insertHighlight("page-1")])).rejects.toMatchObject({ fault: { code: "unknown-page" } });
    await expect(session.submitChange(applyList, [rotate("page-1", 90)])).rejects.toMatchObject({ fault: { code: "unknown-page" } });
  });

  it("puts the pages in a new order as one step, and undo puts them back", async () => {
    const { session } = openSession([[], [], []]);

    await session.submitChange(applyList, [order(["page-3", "page-1", "page-2"])]);

    expect(session.getSnapshot().pageIdList).toEqual(["page-3", "page-1", "page-2"]);

    await session.undo();

    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-2", "page-3"]);
  });

  it("refuses an order that leaves out, repeats or invents a page", async () => {
    const { session } = openSession([[], [], []]);

    for (const pageIdList of [["page-1", "page-2"], ["page-1", "page-1", "page-2"], ["page-1", "page-2", "page-4"]]) {
      await expect(session.submitChange(applyList, [order(pageIdList)])).rejects.toMatchObject({ fault: { code: "page-order-mismatch" } });
    }
    expect(session.getSnapshot().pageIdList).toEqual(["page-1", "page-2", "page-3"]);
  });

  it("keeps the same page list in the snapshot while the order holds", async () => {
    const { session } = openSession([[], []]);
    const before = session.getSnapshot().pageIdList;

    await session.submitChange(applyList, [insertHighlight("page-1")]);

    expect(session.getSnapshot().pageIdList).toBe(before);
  });

  it("hands the writer the document's pages on export: their order and turn, without the removed ones or what lay on them", async () => {
    const { session, writer } = openSession([[], [], []]);

    await session.submitChange(applyList, [insertHighlight("page-2"), insertTextField("page-2", 1), insertHighlight("page-3")]);
    await session.submitChange(applyList, [remove("page-2"), order(["page-3", "page-1"]), rotate("page-3", 270)]);
    await session.exportBytes();

    expect(writer.savedPageListList.at(-1)).toEqual([
      { pageId: "page-3", turn: 270 },
      { pageId: "page-1", turn: 0 },
    ]);
    expect(Object.keys(writer.savedPaintList.at(-1) ?? {})).toEqual(["page-3"]);
    expect(writer.savedFormFieldsList.at(-1)).toEqual({});
  });
});
