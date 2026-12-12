import { expect, it } from "vitest";
import { doRectsIntersect, toRect } from "./rect";

it("normalises a drag made from the bottom right to the top left", () => {
  expect(toRect({ x: 120, y: 80 }, { x: 20, y: 30 })).toEqual({ position: { x: 20, y: 30 }, width: 100, height: 50 });
});

it("treats a click inside a rectangle as hitting it", () => {
  const click = toRect({ x: 15, y: 15 }, { x: 15, y: 15 });

  expect(doRectsIntersect(click, { position: { x: 10, y: 10 }, width: 20, height: 10 })).toBe(true);
});

it("misses a rectangle that lies apart", () => {
  const drag = toRect({ x: 0, y: 0 }, { x: 5, y: 5 });

  expect(doRectsIntersect(drag, { position: { x: 10, y: 10 }, width: 20, height: 10 })).toBe(false);
});
