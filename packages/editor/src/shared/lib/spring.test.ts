import { describe, expect, it } from "vitest";
import { springKeyframes, springOffsetList } from "./spring";

describe("springOffsetList", () => {
  it("starts where the box was let go and ends on its place", () => {
    const offsetList = springOffsetList(120, 0, { durationMs: 350, bounce: 0.2 });

    expect(offsetList[0]).toBe(120);
    expect(offsetList.at(-1)).toBe(0);
  });

  it("passes the place and comes back with bounce, and does not without it", () => {
    expect(Math.min(...springOffsetList(120, 0, { durationMs: 350, bounce: 0.2 }))).toBeLessThan(-1);
    expect(Math.min(...springOffsetList(120, 0, { durationMs: 350, bounce: 0 }))).toBe(0);
  });

  it("keeps the hand's speed at first: thrown away from the place, the box goes further before it turns", () => {
    const thrown = springOffsetList(50, 1, { durationMs: 350, bounce: 0.2 });

    expect(thrown[1]).toBeGreaterThan(50);
  });

  it("settles within about the duration", () => {
    expect(springOffsetList(300, 0, { durationMs: 200, bounce: 0 }).length).toBeLessThan(20);
  });

  it("does not move a box already on its place", () => {
    expect(springOffsetList(0, 0, { durationMs: 350, bounce: 0.2 })).toEqual([0, 0]);
  });
});

it("plays both axes on one clock, the shorter one waiting on its place", () => {
  const { keyframeList, durationMs } = springKeyframes({ x: 200, y: 0 }, { x: 0, y: 0 }, { durationMs: 350, bounce: 0.2 });

  expect(keyframeList[0]).toEqual({ transform: "translate(200px, 0px)" });
  expect(keyframeList.at(-1)).toEqual({ transform: "translate(0px, 0px)" });
  expect(durationMs).toBeCloseTo(((keyframeList.length - 1) * 1000) / 60);
});
