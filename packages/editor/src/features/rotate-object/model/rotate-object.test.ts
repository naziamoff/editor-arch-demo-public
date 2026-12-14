import { expect, it } from "vitest";
import { recordTrack } from "@/shared/analytics/testing/record-track";
import { rotateObject } from "./rotate-object";

const target = { pageId: "p1", objectId: "o1", rotation: 45 };

it("tracks the turn once the core accepted it", async () => {
  const { track, eventList } = recordTrack();

  await rotateObject({ commitChange: () => Promise.resolve(), track }, target, 1);

  expect(eventList).toEqual([{ name: "object.rotated", payload: { pageIndex: 1, rotation: 45 } }]);
});

it("tracks nothing when the core refused the change", async () => {
  const { track, eventList } = recordTrack();

  await expect(rotateObject({ commitChange: () => Promise.reject(new Error("refused")), track }, target, 1)).rejects.toThrow();
  expect(eventList).toEqual([]);
});
