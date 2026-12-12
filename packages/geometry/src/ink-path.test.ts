import { expect, it } from "vitest";
import { distanceToInk, inkAppearance, inkBounds, inkPathData, placeInkPoints } from "./ink-path";

it("leaves a dot for a tap", () => {
  expect(inkPathData([{ x: 10, y: 20 }])).toBe("M10 20l0.1 0.1");
});

it("curves through the midpoints between the points, ending on the last one", () => {
  // Q10 0 10 5 from (0, 0), written as the cubic it equals.
  expect(inkPathData([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }])).toBe("M0 0C6.7 0 10 1.7 10 5L10 10");
});

it("offsets the path by the origin", () => {
  expect(inkPathData([{ x: 0, y: 0 }, { x: 4, y: 0 }], { x: 100, y: 50 })).toBe("M100 50L104 50");
});

it("places the points at the top-left corner of their box", () => {
  expect(placeInkPoints([{ x: 30, y: 12 }, { x: 10, y: 40 }])).toEqual({
    position: { x: 10, y: 12 },
    pointList: [{ x: 20, y: 0 }, { x: 0, y: 28 }],
  });
  expect(inkBounds([{ x: 20, y: 0 }, { x: 0, y: 28 }])).toEqual({ width: 20, height: 28 });
});

it("widens a marker and a highlighter, and fixes the highlighter's opacity", () => {
  expect(inkAppearance("pen", 3, 50)).toEqual({ strokeWidth: 3, opacity: 0.5, blendMode: "normal" });
  expect(inkAppearance("marker", 3, 100)).toEqual({ strokeWidth: 7.2, opacity: 0.9, blendMode: "normal" });
  expect(inkAppearance("highlighter", 3, 100)).toEqual({ strokeWidth: 15, opacity: 0.4, blendMode: "multiply" });
});

it("measures the distance from a page point to the stroke", () => {
  const pointList = [{ x: 0, y: 0 }, { x: 100, y: 0 }];

  expect(distanceToInk({ x: 60, y: 13 }, pointList, { x: 10, y: 10 })).toBe(3);
  expect(distanceToInk({ x: 0, y: 10 }, pointList, { x: 10, y: 10 })).toBe(10);
});
