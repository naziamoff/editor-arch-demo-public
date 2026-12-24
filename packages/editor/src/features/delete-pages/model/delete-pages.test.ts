import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { canDeletePages, deletePages } from "./delete-pages";
import { deletePagesChange } from "./delete-pages-change";

it("removes the pages in one change and tells the host how many", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const kindList: unknown[] = [];

  await deletePages({ commitChange: async (kind) => void kindList.push(kind), notifyHostAboutEvent }, ["page-2", "page-3"]);

  expect(kindList).toEqual([deletePagesChange]);
  expect(eventList).toEqual([{ name: "pages.deleted", payload: { pageCount: 2 } }]);
  expect(deletePagesChange.toPrimitiveList({ pageIdList: ["page-2", "page-3"] })).toEqual([
    { kind: "remove-page", pageId: "page-2" },
    { kind: "remove-page", pageId: "page-3" },
  ]);
});

it("never offers to take every page: a document keeps at least one", () => {
  expect(canDeletePages(["page-1"], 3)).toBe(true);
  expect(canDeletePages(["page-1", "page-2", "page-3"], 3)).toBe(false);
  expect(canDeletePages([], 3)).toBe(false);
});

it("tells the host nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(deletePages({ commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent }, ["page-1"])).rejects.toThrow();
  expect(eventList).toEqual([]);
});
