import { describe, expect, it } from "vitest";
import { boxCenter, normalizeDegrees, rotatePoint } from "./rotation";

describe("rotation", () => {
  it("turns clockwise as seen, with y growing down", () => {
    const turned = rotatePoint({ x: 10, y: 0 }, { x: 0, y: 0 }, 90);

    expect(turned.x).toBeCloseTo(0);
    expect(turned.y).toBeCloseTo(10);
  });

  it("brings an angle into one turn", () => {
    expect(normalizeDegrees(-90)).toBe(270);
    expect(normalizeDegrees(720)).toBe(0);
    expect(normalizeDegrees(45)).toBe(45);
  });

  it("finds the centre of a box", () => {
    expect(boxCenter({ x: 10, y: 20 }, { width: 100, height: 40 })).toEqual({ x: 60, y: 40 });
  });
});
