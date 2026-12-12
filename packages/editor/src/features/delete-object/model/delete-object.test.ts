import { expect, it } from "vitest";
import { recordTrack } from "@/shared/analytics/testing/record-track";
import { deleteObject } from "./delete-object";

const target = { pageId: "p1", objectId: "o1" };

it("tracks the deletion once the core accepted it", async () => {
  const { track, eventList } = recordTrack();

  await deleteObject({ commitChange: () => Promise.resolve(), track }, target, 3);

  expect(eventList).toEqual([{ name: "object.deleted", payload: { pageIndex: 3 } }]);
});

it("tracks nothing when the core refused the change", async () => {
  const { track, eventList } = recordTrack();

  await expect(deleteObject({ commitChange: () => Promise.reject(new Error("refused")), track }, target, 3)).rejects.toThrow();
  expect(eventList).toEqual([]);
});
