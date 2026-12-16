import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/analytics/testing/record-host-events";
import { commitTextEdit } from "./commit-edit";

const edit = { pageId: "p1", objectId: "o1", text: "Total: 42" };

it("tracks the edit once the core accepted it", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await commitTextEdit({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, edit, 1);

  expect(eventList).toEqual([{ name: "text.edited", payload: { pageIndex: 1, length: 9, origin: "file" } }]);
});

it("tracks nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(commitTextEdit({ commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent }, edit, 1)).rejects.toThrow();
  expect(eventList).toEqual([]);
});
