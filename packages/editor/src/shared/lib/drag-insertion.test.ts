import { describe, expect, it } from "vitest";
import { insertionAt, type CardBox } from "./drag-insertion";

describe("insertionAt in rows", () => {
  // Two rows: three cards of 100×200 with a gap of 40, then one.
  const box = (column: number, row: number): CardBox => ({ left: column * 140, top: row * 240, width: 100, height: 200 });
  const boxList = [box(0, 0), box(1, 0), box(2, 0), box(0, 1)];

  it("goes before the first card of the row whose middle is right of the point", () => {
    expect(insertionAt({ x: 160, y: 50 }, boxList, 40, "rows")).toEqual({ index: 1, previousIndex: 0, nextIndex: 1, lineX: 120, lineY: 0 });
  });

  it("goes before the row's first card with nothing on the left", () => {
    expect(insertionAt({ x: 10, y: 50 }, boxList, 40, "rows")).toEqual({ index: 0, previousIndex: null, nextIndex: 0, lineX: -20, lineY: 0 });
  });

  it("goes after the row's last card when the point is right of its middle, even when the next row goes on", () => {
    expect(insertionAt({ x: 400, y: 50 }, boxList, 40, "rows")).toEqual({ index: 3, previousIndex: 2, nextIndex: null, lineX: 400, lineY: 0 });
  });

  it("takes the row the point is level with, the last one below every row and the first one above", () => {
    expect(insertionAt({ x: 400, y: 900 }, boxList, 40, "rows")).toMatchObject({ index: 4, previousIndex: 3, lineY: 240 });
    expect(insertionAt({ x: 10, y: -80 }, boxList, 40, "rows")).toMatchObject({ index: 0, lineY: 0 });
    expect(insertionAt({ x: 10, y: 230 }, boxList, 40, "rows")).toMatchObject({ index: 0, lineY: 0 });
  });

  it("has no place without cards", () => {
    expect(insertionAt({ x: 0, y: 0 }, [], 40, "rows")).toBeNull();
  });
});

describe("insertionAt in a column", () => {
  // Three cards of 100×150, one under another, with a gap of 16; the second is a turned page, 100×70.
  const boxList: CardBox[] = [
    { left: 16, top: 0, width: 100, height: 150 },
    { left: 16, top: 166, width: 100, height: 70 },
    { left: 16, top: 252, width: 100, height: 150 },
  ];

  it("goes before the first card whose middle is below the point, whatever the point's x", () => {
    expect(insertionAt({ x: 500, y: 190 }, boxList, 16, "column")).toEqual({ index: 1, previousIndex: 0, nextIndex: 1, lineX: 16, lineY: 158 });
  });

  it("goes first above the first card's middle, and last below the last one's", () => {
    expect(insertionAt({ x: 0, y: -40 }, boxList, 16, "column")).toEqual({ index: 0, previousIndex: null, nextIndex: 0, lineX: 16, lineY: -8 });
    expect(insertionAt({ x: 0, y: 380 }, boxList, 16, "column")).toEqual({ index: 3, previousIndex: 2, nextIndex: null, lineX: 16, lineY: 410 });
  });

  it("has no place without cards", () => {
    expect(insertionAt({ x: 0, y: 0 }, [], 16, "column")).toBeNull();
  });
});
