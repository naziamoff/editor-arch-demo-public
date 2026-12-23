import { describe, expect, it } from "vitest";
import { boxCenter, rotatePoint } from "@editor/geometry/rotation";
import { handleListFor, resizeFrame, resizeTurnedFrame } from "./resize-frame";

const box = { position: { x: 100, y: 200 }, width: 80, height: 40 };

describe("resizeFrame", () => {
  it("moves only the dragged side and keeps the opposite one", () => {
    expect(resizeFrame(box, "e", { x: 20, y: 99 }, false)).toEqual({ position: { x: 100, y: 200 }, width: 100, height: 40 });
    expect(resizeFrame(box, "w", { x: 20, y: 0 }, false)).toEqual({ position: { x: 120, y: 200 }, width: 60, height: 40 });
    expect(resizeFrame(box, "nw", { x: -10, y: -20 }, false)).toEqual({ position: { x: 90, y: 180 }, width: 90, height: 60 });
  });

  it("never lets a side pass the opposite one", () => {
    expect(resizeFrame(box, "se", { x: -500, y: -500 }, false)).toEqual({ position: { x: 100, y: 200 }, width: 4, height: 4 });
    expect(resizeFrame(box, "n", { x: 0, y: 500 }, false)).toEqual({ position: { x: 100, y: 236 }, width: 80, height: 4 });
  });

  it("keeps the proportions from a corner, following the side that moved more", () => {
    expect(resizeFrame(box, "se", { x: 80, y: 4 }, true)).toEqual({ position: { x: 100, y: 200 }, width: 160, height: 80 });
    expect(resizeFrame(box, "nw", { x: 0, y: 20 }, true)).toEqual({ position: { x: 100, y: 200 }, width: 80, height: 40 });
    expect(resizeFrame(box, "nw", { x: 40, y: 20 }, true)).toEqual({ position: { x: 140, y: 220 }, width: 40, height: 20 });
  });

  it("scales the other side about the centre from an edge when keeping proportions", () => {
    expect(resizeFrame(box, "e", { x: 80, y: 0 }, true)).toEqual({ position: { x: 100, y: 180 }, width: 160, height: 80 });
  });

  it("leaves a side with no length as it is", () => {
    const level = { position: { x: 0, y: 50 }, width: 100, height: 0 };

    expect(resizeFrame(level, "e", { x: 20, y: 30 }, true)).toEqual({ position: { x: 0, y: 50 }, width: 120, height: 0 });
  });
});

describe("handleListFor", () => {
  it("shows all eight, only the corners when keeping proportions, and only the ends of a level line", () => {
    expect(handleListFor(box, false)).toHaveLength(8);
    expect(handleListFor(box, true)).toEqual(["nw", "ne", "se", "sw"]);
    expect(handleListFor({ width: 100, height: 0 }, true)).toEqual(["w", "e"]);
    expect(handleListFor({ width: 0, height: 0 }, false)).toEqual([]);
  });

  it("leaves out the middle handle of a side too short on screen for it", () => {
    expect(handleListFor({ width: 14, height: 14 }, false)).toEqual(["nw", "ne", "se", "sw"]);
    expect(handleListFor({ width: 200, height: 12 }, false)).toEqual(["nw", "n", "ne", "se", "s", "sw"]);
    expect(handleListFor({ width: 150, height: 21 }, false)).toHaveLength(8);
  });
});

describe("resizeTurnedFrame", () => {
  /** Where a point of the unturned frame shows on the page once the frame is turned about its centre. */
  const onPage = (frame: typeof box, local: { x: number; y: number }, rotation: number) =>
    rotatePoint(local, boxCenter(frame.position, frame), rotation);

  it("is a plain resize when the object is not turned", () => {
    expect(resizeTurnedFrame(box, "se", { x: 10, y: 10 }, false, 0)).toEqual(resizeFrame(box, "se", { x: 10, y: 10 }, false));
  });

  it("takes the pointer along the turned sides and keeps the opposite side in place on the page", () => {
    // Turned a half: the east handle shows on the left, so dragging left widens the box.
    const next = resizeTurnedFrame(box, "e", { x: -20, y: 0 }, false, 180);
    const westBefore = onPage(box, { x: box.position.x, y: box.position.y + box.height / 2 }, 180);
    const westAfter = onPage(next, { x: next.position.x, y: next.position.y + next.height / 2 }, 180);

    expect(next.width).toBe(100);
    expect(westAfter.x).toBeCloseTo(westBefore.x);
    expect(westAfter.y).toBeCloseTo(westBefore.y);
  });

  it("keeps the opposite corner in place at any angle", () => {
    const next = resizeTurnedFrame(box, "se", { x: 15, y: 25 }, false, 30);
    const before = onPage(box, box.position, 30);
    const after = onPage(next, next.position, 30);

    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.y).toBeCloseTo(before.y, 1);
  });
});
