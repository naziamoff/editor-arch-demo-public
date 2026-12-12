import { expect, it } from "vitest";
import { placeShapeEnds, shapeBounds, shapePathData, type ShapeKind } from "./shape-path";

const box = (shapeKind: ShapeKind) => ({
  shapeKind,
  start: { x: 0, y: 0 },
  end: { x: 100, y: 40 },
  strokeWidth: 2,
  cornerRadius: 4,
});

it("places a shape dragged up and to the left at the top-left corner of its box", () => {
  expect(placeShapeEnds({ x: 120, y: 80 }, { x: 20, y: 50 })).toEqual({
    position: { x: 20, y: 50 },
    start: { x: 100, y: 30 },
    end: { x: 0, y: 0 },
  });
});

it("measures the box the two ends span, whichever way the shape was drawn", () => {
  expect(shapeBounds({ start: { x: 100, y: 30 }, end: { x: 0, y: 0 } })).toEqual({ width: 100, height: 30 });
});

it("draws a rectangle with rounded corners, and a square one when the radius is zero", () => {
  expect(shapePathData(box("rect"))).toBe("M4 0H96A4 4 0 0 1 100 4V36A4 4 0 0 1 96 40H4A4 4 0 0 1 0 36V4A4 4 0 0 1 4 0Z");
  expect(shapePathData({ ...box("rect"), cornerRadius: 0 })).toBe("M0 0H100V40H0Z");
});

it("never rounds a corner more than half the shorter side", () => {
  expect(shapePathData({ ...box("rect"), cornerRadius: 200 })).toContain("A20 20");
});

it("draws an ellipse as two arcs inside its box", () => {
  expect(shapePathData(box("ellipse"))).toBe("M0 20A50 20 0 1 0 100 20A50 20 0 1 0 0 20Z");
});

it("draws a line from its start to its end, offset by the origin", () => {
  expect(shapePathData({ ...box("line"), start: { x: 0, y: 40 }, end: { x: 100, y: 0 } }, { x: 10, y: 10 })).toBe(
    "M10 50L110 10",
  );
});

it("puts the arrow head at the end the drag finished on", () => {
  const path = shapePathData({ ...box("arrow"), start: { x: 0, y: 0 }, end: { x: 100, y: 0 } });

  expect(path.startsWith("M0 0L100 0M")).toBe(true);
  expect(path).toContain("L100 0L");
});
