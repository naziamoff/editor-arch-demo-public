import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { resizeObject } from "./resize-object";

const target = { pageId: "p1", objectId: "o1", frame: { position: { x: 0, y: 0 }, width: 10, height: 20 } };

it("tells the host about the resize once the core accepted it", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await resizeObject({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, target, 2);

  expect(eventList).toEqual([{ name: "object.resized", payload: { pageIndex: 2 } }]);
});

it("tells the host nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(resizeObject({ commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent }, target, 2)).rejects.toThrow();
  expect(eventList).toEqual([]);
});
