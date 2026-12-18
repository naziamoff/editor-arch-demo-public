import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { deleteObject } from "./delete-object";

const target = { pageId: "p1", objectId: "o1" };

it("tracks the deletion once the core accepted it", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await deleteObject({ submitChange: () => Promise.resolve(), notifyHostAboutEvent }, target, 3);

  expect(eventList).toEqual([{ name: "object.deleted", payload: { pageIndex: 3 } }]);
});

it("tracks nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(deleteObject({ submitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent }, target, 3)).rejects.toThrow();
  expect(eventList).toEqual([]);
});
