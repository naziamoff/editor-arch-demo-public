import { describe, expect, it } from "vitest";
import { insertionAt, type CardBox } from "./insertion";

// Two rows: three cards of 100×200 with a gap of 40, then one.
const box = (column: number, row: number): CardBox => ({ left: column * 140, top: row * 240, width: 100, height: 200 });
const boxList = [box(0, 0), box(1, 0), box(2, 0), box(0, 1)];

describe("insertionAt", () => {
  it("goes before the first card of the row whose middle is right of the point", () => {
    expect(insertionAt({ x: 160, y: 50 }, boxList, 40)).toEqual({ index: 1, leftIndex: 0, rightIndex: 1, lineX: 120, lineTop: 0 });
  });

  it("goes before the row's first card with nothing on the left", () => {
    expect(insertionAt({ x: 10, y: 50 }, boxList, 40)).toEqual({ index: 0, leftIndex: null, rightIndex: 0, lineX: -20, lineTop: 0 });
  });

  it("goes after the row's last card when the point is right of its middle, even when the next row goes on", () => {
    expect(insertionAt({ x: 400, y: 50 }, boxList, 40)).toEqual({ index: 3, leftIndex: 2, rightIndex: null, lineX: 400, lineTop: 0 });
  });

  it("takes the row the point is level with, the last one below every row and the first one above", () => {
    expect(insertionAt({ x: 400, y: 900 }, boxList, 40)).toMatchObject({ index: 4, leftIndex: 3, lineTop: 240 });
    expect(insertionAt({ x: 10, y: -80 }, boxList, 40)).toMatchObject({ index: 0, lineTop: 0 });
    expect(insertionAt({ x: 10, y: 230 }, boxList, 40)).toMatchObject({ index: 0, lineTop: 0 });
  });

  it("has no place without cards", () => {
    expect(insertionAt({ x: 0, y: 0 }, [], 40)).toBeNull();
  });
});
