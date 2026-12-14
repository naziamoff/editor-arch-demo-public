import { expect, it } from "vitest";
import type { PageObject } from "@editor/document/model/primitive";
import { DEFAULT_DRAW_SETTINGS } from "../config/draw-config";
import { appendPoint, buildInkFields } from "./build-stroke";
import { findInkAt } from "./find-ink-at";

const stroke = (id: string, y: number): PageObject => ({
  id,
  type: "ink",
  brush: "pen",
  position: { x: 0, y },
  pointList: [{ x: 0, y: 0 }, { x: 100, y: 0 }],
  color: "#2f7bff",
  width: 3,
  opacity: 100,
});

it("drops a point that lands right on the last one", () => {
  const pointList = [{ x: 10, y: 10 }];

  expect(appendPoint(pointList, { x: 10.5, y: 10.2 })).toBe(pointList);
  expect(appendPoint(pointList, { x: 12, y: 10 })).toHaveLength(2);
});

it("stores a stroke at the corner of its box with the brush and the settings it was drawn with", () => {
  expect(buildInkFields("marker", DEFAULT_DRAW_SETTINGS, [{ x: 30, y: 50 }, { x: 10, y: 70 }])).toEqual({
    position: { x: 10, y: 50 },
    pointList: [{ x: 20, y: 0 }, { x: 0, y: 20 }],
    brush: "marker",
    color: "#2f7bff",
    width: 3,
    opacity: 100,
  });
});

it("erases the topmost stroke within reach and nothing else", () => {
  const objectList = [stroke("ink-1", 50), stroke("ink-2", 52), { ...stroke("text-1", 50), type: "text", text: "", fontSize: 12 } as PageObject];

  expect(findInkAt(objectList, { x: 40, y: 54 })?.id).toBe("ink-2");
  expect(findInkAt(objectList, { x: 40, y: 80 })).toBeNull();
});

it("erases a turned stroke where it shows, not where it lay before the turn", () => {
  // A level stroke from (0, 50) to (100, 50), turned a quarter about (50, 50): it now runs from (50, 0) to (50, 100).
  const turned = { ...stroke("ink-1", 50), rotation: 90 } as PageObject;

  expect(findInkAt([turned], { x: 50, y: 10 })?.id).toBe("ink-1");
  expect(findInkAt([turned], { x: 10, y: 50 })).toBeNull();
});
