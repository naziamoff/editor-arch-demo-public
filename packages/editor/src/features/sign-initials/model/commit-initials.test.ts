import { expect, it } from "vitest";
import type { SignatureDrawing } from "@editor/document/model/primitive";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { commitInitials } from "./commit-initials";
import { insertInitialsChange } from "./initials-change";

const drawing: SignatureDrawing = { width: 40, height: 20, color: "#15161b", strokeList: [{ pointList: [{ x: 0, y: 0 }], width: 3 }], outlineList: [] };
const box = { position: { x: 10, y: 20 }, width: 56, height: 28 };

it("puts initials on every page in one change: one undo step takes them all away", () => {
  const primitiveList = insertInitialsChange.toPrimitiveList({
    placementList: [
      { pageId: "p1", initials: { ...box, role: "initials", drawing } },
      { pageId: "p2", initials: { ...box, role: "initials", drawing } },
    ],
  });

  expect(primitiveList).toEqual([
    { kind: "insert-mark-object", pageId: "p1", mark: { type: "signature", ...box, role: "initials", drawing } },
    { kind: "insert-mark-object", pageId: "p2", mark: { type: "signature", ...box, role: "initials", drawing } },
  ]);
});

it("commits once and tells the host whether every page got the initials", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const committed: unknown[] = [];

  await commitInitials(
    { commitChange: async (_kind, payload) => void committed.push(payload), notifyHostAboutEvent },
    { placementList: [{ pageId: "p1", box }, { pageId: "p2", box }], drawing },
    { pageIndex: 1, allPages: true },
  );

  expect(committed).toHaveLength(1);
  expect(eventList).toEqual([{ name: "signInitials.committed", payload: { pageIndex: 1, allPages: true } }]);
});

it("tells the host nothing when the core refused the initials", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(
    commitInitials(
      { commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent },
      { placementList: [{ pageId: "p1", box }], drawing },
      { pageIndex: 0, allPages: false },
    ),
  ).rejects.toThrow();
  expect(eventList).toEqual([]);
});
