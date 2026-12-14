import { expect, it } from "vitest";
import { recordTrack } from "@/shared/analytics/testing/record-track";
import { resizeObject } from "./resize-object";

const target = { pageId: "p1", objectId: "o1", frame: { position: { x: 0, y: 0 }, width: 10, height: 20 } };

it("tracks the resize once the core accepted it", async () => {
  const { track, eventList } = recordTrack();

  await resizeObject({ commitChange: () => Promise.resolve(), track }, target, 2);

  expect(eventList).toEqual([{ name: "object.resized", payload: { pageIndex: 2 } }]);
});

it("tracks nothing when the core refused the change", async () => {
  const { track, eventList } = recordTrack();

  await expect(resizeObject({ commitChange: () => Promise.reject(new Error("refused")), track }, target, 2)).rejects.toThrow();
  expect(eventList).toEqual([]);
});
