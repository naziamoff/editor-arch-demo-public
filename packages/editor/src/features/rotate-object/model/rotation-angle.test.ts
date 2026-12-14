import { describe, expect, it } from "vitest";
import { pointerAngle, rotationAt } from "./rotation-angle";

const center = { x: 100, y: 100 };

describe("pointerAngle", () => {
  it("is 0 straight up and grows clockwise", () => {
    expect(pointerAngle(center, { x: 100, y: 0 })).toBe(0);
    expect(pointerAngle(center, { x: 200, y: 100 })).toBe(90);
    expect(pointerAngle(center, { x: 100, y: 200 })).toBe(180);
    expect(pointerAngle(center, { x: 0, y: 100 })).toBe(270);
  });
});

describe("rotationAt", () => {
  it("adds how far the pointer went round to the start turn, in whole degrees", () => {
    expect(rotationAt(30, 10, 55.4, false)).toBe(75);
    expect(rotationAt(350, 0, 20, false)).toBe(10);
  });

  it("snaps to steps of 15° with snap on", () => {
    expect(rotationAt(0, 0, 37, true)).toBe(30);
    expect(rotationAt(0, 0, 38, true)).toBe(45);
  });
});
