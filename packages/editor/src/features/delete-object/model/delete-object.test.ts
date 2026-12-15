import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { deleteObject } from "./delete-object";

const target = { pageId: "p1", objectId: "o1" };

it("tells the host about the deletion once the core accepted it", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await deleteObject({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, target, 3);

  expect(eventList).toEqual([{ name: "object.deleted", payload: { pageIndex: 3 } }]);
});

it("tells the host nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(deleteObject({ commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent }, target, 3)).rejects.toThrow();
  expect(eventList).toEqual([]);
});
