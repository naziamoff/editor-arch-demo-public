import { expect, it } from "vitest";
import { recordTrack } from "@/shared/analytics/testing/record-track";
import { DEFAULT_SHAPE_SETTINGS } from "../config/shape-config";
import { buildShapeFields } from "./build-shape";
import { commitShape, restyleShape } from "./commit-shape";

const shape = buildShapeFields(DEFAULT_SHAPE_SETTINGS, { x: 0, y: 0 }, { x: 40, y: 20 });

it("tracks a new shape once the core accepted it, with its kind but not its colours", async () => {
  const { track, eventList } = recordTrack();

  await commitShape({ commitChange: () => Promise.resolve(), track }, { pageId: "p1", shape }, { pageIndex: 2, isClick: false });

  expect(eventList).toEqual([{ name: "shape.added", payload: { pageIndex: 2, isClick: false, shapeKind: "rect" } }]);
});

it("tracks nothing when the core refused the shape", async () => {
  const { track, eventList } = recordTrack();
  const commitChange = () => Promise.reject(new Error("refused"));

  await expect(commitShape({ commitChange, track }, { pageId: "p1", shape }, { pageIndex: 0, isClick: true })).rejects.toThrow();
  expect(eventList).toEqual([]);
});

it("names the property a restyle changed", async () => {
  const { track, eventList } = recordTrack();

  await restyleShape({ commitChange: () => Promise.resolve(), track }, { pageId: "p1", objectId: "shape-1", patch: { fillColor: null } });

  expect(eventList).toEqual([{ name: "shape.restyled", payload: { property: "fillColor" } }]);
});
