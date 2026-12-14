import { describe, expect, it } from "vitest";
import { drawingFromOutlines, drawingFromStrokes, placedSize } from "./build-drawing";
import { fitWithin, inkMaskOf } from "./ink-mask";

describe("drawingFromStrokes", () => {
  it("crops the drawing to its ink, half a line's width round the points", () => {
    const drawing = drawingFromStrokes(
      [
        { pointList: [{ x: 100, y: 50 }, { x: 200, y: 90 }], width: 4 },
        { pointList: [{ x: 150, y: 70 }], width: 4 },
      ],
      "#15161b",
    );

    expect(drawing).toEqual({
      width: 104,
      height: 44,
      color: "#15161b",
      strokeList: [
        { pointList: [{ x: 2, y: 2 }, { x: 102, y: 42 }], width: 4 },
        { pointList: [{ x: 52, y: 22 }], width: 4 },
      ],
      outlineList: [],
    });
  });

  it("gives nothing for an empty pad", () => {
    expect(drawingFromStrokes([], "#000000")).toBeNull();
    expect(drawingFromStrokes([{ pointList: [], width: 3 }], "#000000")).toBeNull();
  });
});

describe("drawingFromOutlines", () => {
  it("crops to the outlines and brings a 2× trace back to its on-screen size", () => {
    const drawing = drawingFromOutlines([[{ x: 20, y: 10 }, { x: 60, y: 10 }, { x: 60, y: 30 }]], "#2f55d4", 2);

    expect(drawing).toEqual({
      width: 20,
      height: 10,
      color: "#2f55d4",
      strokeList: [],
      outlineList: [[{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }]],
    });
  });

  it("gives nothing without outlines", () => {
    expect(drawingFromOutlines([], "#000000")).toBeNull();
  });
});

describe("placedSize", () => {
  it("keeps the drawing's proportions at the given height", () => {
    expect(placedSize({ width: 300, height: 100 }, 44)).toEqual({ width: 132, height: 44 });
  });
});

describe("inkMaskOf", () => {
  it("takes dark opaque pixels as ink and averages their colour", () => {
    // white, navy, transparent black, light grey
    const rgba = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 128, 255, 0, 0, 0, 0, 200, 200, 200, 255]);
    const { mask, color, inkCount } = inkMaskOf(rgba, 4, 1);

    expect([...mask]).toEqual([0, 1, 0, 0]);
    expect(color).toBe("#000080");
    expect(inkCount).toBe(1);
  });

  it("takes every opaque pixel when asked, for text drawn on a blank canvas", () => {
    const rgba = new Uint8ClampedArray([230, 230, 230, 255, 0, 0, 0, 0]);

    expect([...inkMaskOf(rgba, 2, 1, { anyOpaque: true }).mask]).toEqual([1, 0]);
  });
});

describe("fitWithin", () => {
  it("brings the longer side down to the limit and never enlarges", () => {
    expect(fitWithin(2400, 600, 1200)).toEqual({ width: 1200, height: 300 });
    expect(fitWithin(800, 300, 1200)).toEqual({ width: 800, height: 300 });
  });
});
