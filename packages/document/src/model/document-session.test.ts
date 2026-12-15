import { describe, expect, it } from "vitest";
import { createFakeWriter, fakePdfSource, type FakeWriterOptions } from "../testing/fake-writer";
import type { PageText } from "@editor/engine-contract/document-writer";
import type { ChangeKind } from "./change-kind";
import { createDocumentSession, type DocumentSession } from "./document-session";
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

function openSession(textByPage?: string[][], writerOptions?: FakeWriterOptions) {
  const writer = createFakeWriter(writerOptions);
  const session = createDocumentSession({ writer, source: fakePdfSource(textByPage) });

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

    await session.applyChange(applyList, [insertText("page-2", "Hello")]);

    expect(readTextList(session, "page-2")).toEqual(["Hello"]);
    expect(session.getSnapshot().canUndo).toBe(true);
  });

  it("returns the page to its previous state on undo and restores it on redo", async () => {
    const { session } = openSession();

    await session.applyChange(applyList, [insertText("page-1", "Hello")]);
    await session.undo();

    expect(session.getSnapshot().pageById["page-1"]?.objectList).toEqual([]);
    expect(session.getSnapshot().canRedo).toBe(true);

    await session.redo();

    expect(readTextList(session, "page-1")).toEqual(["Hello"]);
  });

  it("brings back a removed object with the same id on undo, file text and marks alike", async () => {
    const { session } = openSession([["Title"]]);

    await session.applyChange(applyList, [insertHighlight("page-1")]);
    const idList = readIdList(session, "page-1");

    await session.applyChange(
      applyList,
      idList.map((objectId) => ({ kind: "remove-object", pageId: "page-1", objectId })),
    );

    expect(readIdList(session, "page-1")).toEqual([]);

    await session.undo();

    expect(readIdList(session, "page-1")).toEqual(idList);
  });

  it("never gives a new object the id of one undone", async () => {
    const { session } = openSession();

    await session.applyChange(applyList, [insertText("page-1", "First")]);
    const [firstId] = readIdList(session, "page-1");

    await session.undo();
    await session.applyChange(applyList, [insertText("page-1", "Second")]);

    expect(readIdList(session, "page-1")).not.toContain(firstId);
  });

  it("refuses a primitive for an object that is not there before the writer is asked anything", async () => {
    const { session, writer } = openSession();

    await expect(
      session.applyChange(applyList, [{ kind: "remove-object", pageId: "page-1", objectId: "nope" }]),
    ).rejects.toThrow(/no object nope/);
    expect(writer.renderedPageIdList).toEqual([]);
    expect(session.getSnapshot().canUndo).toBe(false);
  });
});

/**
 * A writer whose `renderPageText` waits until the test releases it, one call at a time, in call order, until
 * `stopHolding` lets every later call through.
 */
function openHeldSession(textByPage?: string[][]) {
  const pendingList: { pageId: string; release: () => void }[] = [];
  let isHolding = true;
  const fake = createFakeWriter();
  const writer = {
    ...fake,
    renderPageText: async (pageId: string, textList: readonly PageText[]) => {
      if (isHolding) await new Promise<void>((release) => pendingList.push({ pageId, release }));
      await fake.renderPageText(pageId, textList);
    },
  };
  const session = createDocumentSession({ writer, source: fakePdfSource(textByPage) });
  const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  const releaseNext = async () => {
    await flush();
    pendingList.shift()?.release();
    await flush();
  };

  const stopHolding = () => {
    isHolding = false;
  };

  return { writer: fake, session, pendingList, releaseNext, flush, stopHolding };
}

describe("operations started together", () => {
  it("keeps both of two changes started without waiting, and undoes them one at a time", async () => {
    const { session, releaseNext, stopHolding } = openHeldSession();
    const first = session.applyChange(applyList, [insertText("page-1", "A")]);
    const second = session.applyChange(applyList, [insertText("page-1", "B")]);

    await releaseNext();
    await releaseNext();
    await Promise.all([first, second]);
    stopHolding();

    expect(readTextList(session, "page-1")).toEqual(["A", "B"]);

    await session.undo();

    expect(readTextList(session, "page-1")).toEqual(["A"]);

    await session.undo();

    expect(readTextList(session, "page-1")).toEqual([]);
    expect(session.getSnapshot().canUndo).toBe(false);
  });

  it("asks the writer for one page at a time, never for two at once", async () => {
    const { session, pendingList, flush, releaseNext } = openHeldSession();
    const first = session.applyChange(applyList, [insertText("page-1", "A")]);
    const second = session.applyChange(applyList, [insertText("page-2", "B")]);

    await flush();

    expect(pendingList.map((pending) => pending.pageId)).toEqual(["page-1"]);

    await releaseNext();

    expect(pendingList.map((pending) => pending.pageId)).toEqual(["page-2"]);

    await releaseNext();
    await Promise.all([first, second]);
  });

  it("undoes the change still in progress when undo is asked meanwhile", async () => {
    const { session, releaseNext } = openHeldSession();

    const change = session.applyChange(applyList, [insertText("page-1", "A")]);
    const undo = session.undo();

    await releaseNext();
    await releaseNext();
    await Promise.all([change, undo]);

    expect(readTextList(session, "page-1")).toEqual([]);
    expect(session.getSnapshot().canRedo).toBe(true);
  });

  it("exports after the changes asked before it, never a half-rebuilt document", async () => {
    const { session, writer, releaseNext } = openHeldSession();

    const change = session.applyChange(applyList, [insertText("page-1", "A"), insertHighlight("page-1")]);
    const exported = session.exportBytes();

    await releaseNext();
    await Promise.all([change, exported]);

    expect(writer.renderedPageIdList).toEqual(["page-1"]);
    expect(Object.keys(writer.savedPaintList[0] ?? {})).toEqual(["page-1"]);
  });

  it("goes on with the next operation after one fails, and each caller gets its own outcome", async () => {
    const { session } = openSession();
    const failed = session.applyChange(applyList, [{ kind: "remove-object", pageId: "page-1", objectId: "nope" }]);
    const succeeded = session.applyChange(applyList, [insertText("page-1", "A")]);

    await expect(failed).rejects.toThrow(/no object nope/);
    await expect(succeeded).resolves.toBeUndefined();
    expect(readTextList(session, "page-1")).toEqual(["A"]);
  });

  it("reads the change's primitives when its turn comes, on the document as it is then", async () => {
    const { session, releaseNext } = openHeldSession();
    const insert = session.applyChange(applyList, [insertText("page-1", "A")]);
    // Asked before the text exists: the id is looked up only once the insert is done.
    const removeAll: ChangeKind<string> = {
      type: "remove-all",
      toPrimitiveList: (pageId) => readIdList(session, pageId).map((objectId) => ({ kind: "remove-object", pageId, objectId })),
    };
    const remove = session.applyChange(removeAll, "page-1");

    await releaseNext();
    await releaseNext();
    await Promise.all([insert, remove]);

    expect(readIdList(session, "page-1")).toEqual([]);
  });

  it("refuses, in development, an operation queued from inside another", async () => {
    const writer = createFakeWriter();
    let nested: Promise<void> | undefined;
    const session: DocumentSession = createDocumentSession({
      writer,
      source: fakePdfSource(),
      isDev: true,
      onBytesChange: () => {
        nested = session.undo();
      },
    });

    await session.applyChange(applyList, [insertText("page-1", "A")]);

    await expect(nested).rejects.toThrow(/queued from inside another/);
    expect(readTextList(session, "page-1")).toEqual(["A"]);
  });
});

describe("what the writer is asked", () => {
  it("asks the writer to show exactly the page's text: a removed file run is left out, added text has no source", async () => {
    const { session, writer } = openSession([["Keep", "Drop"]]);
    const dropId = readIdList(session, "page-1")[1] ?? "";

    await session.applyChange(applyList, [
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

    await session.applyChange(applyList, [insertText("page-2", "A"), insertText("page-2", "B"), insertHighlight("page-3")]);

    expect(writer.renderedPageIdList).toEqual(["page-2"]);
  });

  it("keeps marks in the core: a mark-only change, its removal and undo never reach the writer", async () => {
    const { session, writer } = openSession();

    await session.applyChange(applyList, [insertHighlight("page-1")]);
    const [markId] = readIdList(session, "page-1");

    expect(session.getSnapshot().pageById["page-1"]?.boundsById[markId ?? ""]).toEqual({ width: 10, height: 10 });

    await session.applyChange(applyList, [{ kind: "remove-object", pageId: "page-1", objectId: markId ?? "" }]);
    await session.undo();
    await session.undo();

    expect(writer.renderedPageIdList).toEqual([]);
  });

  it("lists marks under text, as the page paints them", async () => {
    const { session } = openSession();

    await session.applyChange(applyList, [insertText("page-1", "Hello"), insertHighlight("page-1")]);

    expect(session.getSnapshot().pageById["page-1"]?.objectList.map((pageObject) => pageObject.type)).toEqual([
      "highlight",
      "text",
    ]);
  });

  it("hands the writer the marks as paint on export, and an undone mark is no longer painted", async () => {
    const { session, writer } = openSession();

    await session.applyChange(applyList, [insertHighlight("page-2")]);
    await session.exportBytes();
    await session.undo();
    await session.exportBytes();

    expect(writer.savedPaintList).toEqual([
      { "page-2": [{ kind: "fill-rect", x: 0, y: 0, width: 10, height: 10, color: { r: 1, g: 1, b: 0 }, opacity: 0.45 }] },
      {},
    ]);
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
      session.applyChange(applyList, [
        { kind: "edit-text-object", pageId: "page-1", objectId: titleId, text: "Changed" },
        insertText("page-2", "Привіт"),
      ]),
    ).rejects.toMatchObject({ failure: { reason: "no-glyph" } });

    expect(session.getSnapshot()).toBe(snapshotBefore);
    expect(writer.renderedTextByPageId.get("page-1")).toMatchObject([{ sourceIndex: 0, text: "Title" }]);
  });

  it("keeps an undo it could not do, so it can be tried again", async () => {
    let refuse = false;
    const { session } = openSession([["Title"]], { refuse: () => refuse });

    await session.applyChange(applyList, [insertText("page-1", "Hello")]);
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

    await session.applyChange(applyList, [insertText("page-2", "Hello")]);

    const snapshotAfter = session.getSnapshot();

    expect(snapshotAfter.pageById["page-1"]).toBe(snapshotBefore.pageById["page-1"]);
    expect(snapshotAfter.pageById["page-2"]).not.toBe(snapshotBefore.pageById["page-2"]);
    expect(snapshotAfter.pageIdList).toBe(snapshotBefore.pageIdList);
  });

  it("notifies subscribers once per change", async () => {
    const { session } = openSession();
    let notificationCount = 0;

    session.subscribe(() => {
      notificationCount += 1;
    });
    await session.applyChange(applyList, [insertText("page-1", "Hello"), insertText("page-1", "World")]);

    expect(notificationCount).toBe(1);
  });

  it("marks text added in the editor as such, but not the file's own", async () => {
    const { session } = openSession([["Title"]]);

    await session.applyChange(applyList, [insertText("page-1", "Hello")]);

    const page = session.getSnapshot().pageById["page-1"];
    const [titleId, helloId] = readIdList(session, "page-1");

    expect(page?.sessionAddedIdSet.has(helloId ?? "")).toBe(true);
    expect(page?.sessionAddedIdSet.has(titleId ?? "")).toBe(false);
  });

  it("hides text edited down to nothing, and shows it again on undo", async () => {
    const { session } = openSession([["Title"]]);
    const titleId = readIdList(session, "page-1")[0] ?? "";

    await session.applyChange(applyList, [{ kind: "edit-text-object", pageId: "page-1", objectId: titleId, text: " " }]);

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
    await session.applyChange(applyList, [insertText("page-1", "Hello")]);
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

    await session.applyChange(applyList, [insertHighlight("page-1")]);
    await session.undo();

    expect(syncCount).toBe(0);
  });

  it("bumps contentRevision only on pages whose PDF bytes changed", async () => {
    const { session } = openSession();
    const readContentRevision = (pageId: string) => session.getSnapshot().pageById[pageId]?.contentRevision;

    await session.applyChange(applyList, [insertText("page-2", "Hello")]);

    expect([readContentRevision("page-1"), readContentRevision("page-2")]).toEqual([0, 1]);

    await session.applyChange(applyList, [insertHighlight("page-2")]);

    expect(readContentRevision("page-2")).toBe(1);

    await session.undo();
    await session.undo();

    expect([readContentRevision("page-1"), readContentRevision("page-2")]).toEqual([0, 2]);
  });
});
