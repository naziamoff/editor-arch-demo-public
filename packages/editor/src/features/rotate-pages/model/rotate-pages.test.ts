import { expect, it } from "vitest";
import type { DocumentSnapshot, PageSnapshot } from "@editor/document/model/document-session";
import type { PageTurn } from "@editor/document/model/primitive";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { rotatePages } from "./rotate-pages";
import { rotatePagesChange, type RotatePagesPayload } from "./rotate-pages-change";

function snapshotWith(turnById: Record<string, PageTurn>): DocumentSnapshot {
  const pageById = Object.fromEntries(
    Object.entries(turnById).map(([id, turn]) => [id, { id, width: 100, height: 100, turn } as PageSnapshot]),
  );

  return { pageIdList: Object.keys(turnById), pageById, asksForPassword: false, canUndo: false, canRedo: false, revision: 0 };
}

it("turns each page a quarter turn on from its own turn, in one change, and tells the host how many", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const payloadList: RotatePagesPayload[] = [];
  const commitChange = async <T,>(_kind: unknown, payload: T) => {
    payloadList.push(payload as RotatePagesPayload);
  };

  await rotatePages(
    { commitChange, notifyHostAboutEvent, readSnapshot: () => snapshotWith({ "page-1": 0, "page-2": 270 }) },
    ["page-1", "page-2"],
  );

  expect(payloadList).toEqual([{ pageList: [{ pageId: "page-1", turn: 90 }, { pageId: "page-2", turn: 0 }] }]);
  expect(eventList).toEqual([{ name: "pages.rotated", payload: { pageCount: 2 } }]);
});

it("describes the change as one rotate-page primitive per page", () => {
  expect(rotatePagesChange.toPrimitiveList({ pageList: [{ pageId: "page-3", turn: 180 }] })).toEqual([
    { kind: "rotate-page", pageId: "page-3", turn: 180 },
  ]);
});

it("tells the host nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(
    rotatePages(
      { commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent, readSnapshot: () => snapshotWith({ "page-1": 0 }) },
      ["page-1"],
    ),
  ).rejects.toThrow();
  expect(eventList).toEqual([]);
});
