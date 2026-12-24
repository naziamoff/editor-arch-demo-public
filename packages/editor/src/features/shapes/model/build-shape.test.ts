import { expect, it } from "vitest";
import { DEFAULT_SHAPE_SETTINGS } from "../config/shape-config";
import { buildShapeFields, clickEnds, constrainEnd } from "./build-shape";

const origin = { x: 100, y: 100 };

it("makes a constrained box square on its longer side, in the direction of the drag", () => {
  expect(constrainEnd("rect", origin, { x: 40, y: 130 })).toEqual({ x: 40, y: 160 });
});

it("snaps a constrained line to the nearest 45° and keeps its length", () => {
  expect(constrainEnd("line", origin, { x: 200, y: 110 })).toEqual({ x: 200.5, y: 100 });
  expect(constrainEnd("arrow", origin, { x: 170, y: 160 })).toEqual({ x: 165.19, y: 165.19 });
});

it("centres the box a click adds on the click", () => {
  expect(clickEnds("ellipse", origin)).toEqual({ from: { x: 47.5, y: 66 }, to: { x: 152.5, y: 134 } });
});

it("adds a line rising to the right on a click", () => {
  const { from, to } = clickEnds("line", origin);

  expect(from.x).toBeLessThan(to.x);
  expect(from.y).toBeGreaterThan(to.y);
});

it("keeps where the drag started, so an arrow points the way it was drawn", () => {
  expect(buildShapeFields({ ...DEFAULT_SHAPE_SETTINGS, shapeKind: "arrow" }, { x: 50, y: 20 }, { x: 10, y: 60 })).toMatchObject({
    position: { x: 10, y: 20 },
    start: { x: 40, y: 0 },
    end: { x: 0, y: 40 },
  });
});

it("never fills a line, even with a fill colour set", () => {
  const settings = { ...DEFAULT_SHAPE_SETTINGS, shapeKind: "line" as const, fillColor: "#2f7bff" };

  expect(buildShapeFields(settings, origin, { x: 150, y: 150 }).fillColor).toBeNull();
});

it("gives a click on a turned page the shape the screen would show on an upright one", () => {
  // Turned 90°: the box is 105 across and 68 down the screen, so 68 across and 105 down the page.
  const box = clickEnds("rect", { x: 100, y: 100 }, 90);

  expect(Math.abs(box.to.x - box.from.x)).toBe(68);
  expect(Math.abs(box.to.y - box.from.y)).toBe(105);

  // The line still rises to the right on the screen: its end is right of its start as the page is shown.
  const line = clickEnds("line", { x: 100, y: 100 }, 180);

  expect(line.to.x).toBeLessThan(line.from.x);
  expect(line.to.y).toBeGreaterThan(line.from.y);
});
