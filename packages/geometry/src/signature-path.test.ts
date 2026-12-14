import { describe, expect, it } from "vitest";
import { closedCurvePathData, signaturePathSet, signatureScale } from "./signature-path";

describe("signatureScale", () => {
  it("fits the drawing into the box with its proportions kept", () => {
    expect(signatureScale({ width: 200, height: 50 }, { width: 100, height: 25 })).toBe(0.5);
    expect(signatureScale({ width: 200, height: 50 }, { width: 100, height: 100 })).toBe(0.5);
  });

  it("leaves an empty drawing at its own size", () => {
    expect(signatureScale({ width: 0, height: 0 }, { width: 10, height: 10 })).toBe(1);
  });
});

describe("closedCurvePathData", () => {
  it("closes a smoothed curve through the midpoints of the sides", () => {
    const pathData = closedCurvePathData([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);

    expect(pathData.startsWith("M0 5C")).toBe(true);
    expect(pathData.endsWith("0 5Z")).toBe(true);
    expect(pathData.match(/C/g)).toHaveLength(4);
  });

  it("draws nothing for fewer than three points", () => {
    expect(closedCurvePathData([{ x: 0, y: 0 }, { x: 1, y: 1 }])).toBe("");
  });
});

describe("signaturePathSet", () => {
  const drawing = {
    width: 100,
    height: 40,
    strokeList: [{ pointList: [{ x: 0, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 0 }], width: 4 }],
    outlineList: [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]],
  };

  it("scales and places strokes and their width with the box", () => {
    const { strokeList } = signaturePathSet(drawing, { width: 50, height: 20 }, { x: 10, y: 20 });

    expect(strokeList).toEqual([{ pathData: expect.stringMatching(/^M10 20C/), width: 2 }]);
    expect(strokeList[0]?.pathData.endsWith("L60 20")).toBe(true);
  });

  it("puts every outline in one path", () => {
    const { outlinePathData } = signaturePathSet({ ...drawing, outlineList: [drawing.outlineList[0]!, drawing.outlineList[0]!] }, drawing);

    expect(outlinePathData.match(/M/g)).toHaveLength(2);
  });
});
