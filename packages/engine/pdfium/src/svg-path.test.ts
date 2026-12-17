import { expect, it } from "vitest";
import { parseSvgPath } from "./svg-path";

it("reads moves, lines, H, V and Z as absolute steps", () => {
  expect(parseSvgPath("M10 20H30V40H10Z")).toEqual([
    { kind: "move", x: 10, y: 20 },
    { kind: "line", x: 30, y: 20 },
    { kind: "line", x: 30, y: 40 },
    { kind: "line", x: 10, y: 40 },
    { kind: "close" },
  ]);
});

it("makes relative steps absolute, and pairs after a move lines", () => {
  expect(parseSvgPath("M5 5l0.1 0.1 1 1")).toEqual([
    { kind: "move", x: 5, y: 5 },
    { kind: "line", x: 5.1, y: 5.1 },
    { kind: "line", x: 6.1, y: 6.1 },
  ]);
});

it("turns a quadratic into the cubic that draws the same curve", () => {
  expect(parseSvgPath("M0 0Q30 30 60 0")).toEqual([
    { kind: "move", x: 0, y: 0 },
    { kind: "cubic", x1: 20, y1: 20, x2: 40, y2: 20, x: 60, y: 0 },
  ]);
});

it("turns a half-circle arc into two quarter cubics that end where the arc does", () => {
  const segmentList = parseSvgPath("M0 0A10 10 0 0 1 20 0");
  const last = segmentList.at(-1);

  expect(segmentList).toHaveLength(3);
  expect(last).toMatchObject({ kind: "cubic", x: 20, y: 0 });
  // The middle of a clockwise half-circle from (0,0) to (20,0), y down, is at its top: (10, -10).
  expect(segmentList[1]).toMatchObject({ kind: "cubic" });
  expect((segmentList[1] as { x: number }).x).toBeCloseTo(10, 6);
  expect((segmentList[1] as { y: number }).y).toBeCloseTo(-10, 6);
});
