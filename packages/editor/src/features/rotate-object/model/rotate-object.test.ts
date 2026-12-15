import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { rotateObject } from "./rotate-object";

const target = { pageId: "p1", objectId: "o1", rotation: 45 };

it("tells the host about the turn once the core accepted it", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await rotateObject({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, target, 1);

  expect(eventList).toEqual([{ name: "object.rotated", payload: { pageIndex: 1, rotation: 45 } }]);
});

it("tells the host nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(rotateObject({ commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent }, target, 1)).rejects.toThrow();
  expect(eventList).toEqual([]);
});
