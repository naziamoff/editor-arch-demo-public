import { expect, it } from "vitest";
import type { DocumentSnapshot } from "@editor/document/model/document-session";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { movePages } from "./move-pages";
import { movePagesChange, type MovePagesPayload } from "./move-pages-change";

function snapshotOf(pageIdList: string[]): DocumentSnapshot {
  return { pageIdList, pageById: {}, asksForPassword: false, canUndo: false, canRedo: false, revision: 0 };
}

function recordCommits() {
  const payloadList: MovePagesPayload[] = [];
  const commitChange = async <T,>(_kind: unknown, payload: T) => {
    payloadList.push(payload as MovePagesPayload);
  };

  return { payloadList, commitChange };
}

it("commits the whole new order in one change and tells the host how many pages moved", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const { payloadList, commitChange } = recordCommits();

  await movePages(
    { commitChange, notifyHostAboutEvent, readSnapshot: () => snapshotOf(["page-1", "page-2", "page-3"]) },
    ["page-1", "page-2"],
    null,
  );

  expect(payloadList).toEqual([{ pageIdList: ["page-3", "page-1", "page-2"] }]);
  expect(eventList).toEqual([{ name: "pages.moved", payload: { pageCount: 2 } }]);
});

it("makes no step and tells nothing when the pages stay where they were", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const { payloadList, commitChange } = recordCommits();

  await movePages(
    { commitChange, notifyHostAboutEvent, readSnapshot: () => snapshotOf(["page-1", "page-2", "page-3"]) },
    ["page-2"],
    "page-3",
  );

  expect(payloadList).toEqual([]);
  expect(eventList).toEqual([]);
});

it("tells the host nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(
    movePages(
      { commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent, readSnapshot: () => snapshotOf(["page-1", "page-2"]) },
      ["page-2"],
      "page-1",
    ),
  ).rejects.toThrow();
  expect(eventList).toEqual([]);
});

it("describes the change as one order-pages primitive", () => {
  expect(movePagesChange.toPrimitiveList({ pageIdList: ["page-2", "page-1"] })).toEqual([
    { kind: "order-pages", pageIdList: ["page-2", "page-1"] },
  ]);
});
