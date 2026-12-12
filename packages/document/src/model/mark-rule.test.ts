import { describe, expect, it } from "vitest";
import { markBounds, markPaint, toRgb } from "./mark-rule";
import type { InkObject, ShapeObject } from "./primitive";

const blueBox: ShapeObject = {
  id: "shape-1",
  type: "shape",
  position: { x: 40, y: 60 },
  shapeKind: "rect",
  start: { x: 0, y: 0 },
  end: { x: 120, y: 50 },
  strokeColor: "#2f7bff",
  fillColor: null,
  strokeWidth: 2,
  cornerRadius: 0,
};

const greenInk: InkObject = {
  id: "ink-1",
  type: "ink",
  position: { x: 40, y: 60 },
  brush: "pen",
  pointList: [{ x: 0, y: 0 }, { x: 20, y: 10 }, { x: 40, y: 0 }],
  color: "#16a34a",
  width: 3,
  opacity: 100,
};

describe("toRgb", () => {
  it("reads hex and rgb() colours, and falls back to yellow", () => {
    expect(toRgb("#ff0000")).toEqual({ r: 1, g: 0, b: 0 });
    expect(toRgb("rgb(0, 255, 0)")).toEqual({ r: 0, g: 1, b: 0 });
    expect(toRgb("yellow")).toEqual({ r: 1, g: 1, b: 0 });
  });
});

describe("mark paint", () => {
  it("paints a highlight as a see-through filled box where it lies", () => {
    expect(
      markPaint({ id: "h", type: "highlight", position: { x: 10, y: 20 }, width: 50, height: 8, color: "#ffff00" }),
    ).toEqual([{ kind: "fill-rect", x: 10, y: 20, width: 50, height: 8, color: { r: 1, g: 1, b: 0 }, opacity: 0.45 }]);
  });

  it("strokes a shape's path on the page, with round caps and no fill unless it has one", () => {
    const [paint] = markPaint(blueBox);

    expect(paint).toMatchObject({
      kind: "path",
      pathData: expect.stringMatching(/^M40 60/),
      stroke: { width: 2, opacity: 1, lineCap: "round" },
      fill: null,
      blendMode: "normal",
    });
  });

  it("fills a closed shape but never a line", () => {
    expect(markPaint({ ...blueBox, fillColor: "#2f7bff" })[0]).toMatchObject({ fill: toRgb("#2f7bff") });
    expect(markPaint({ ...blueBox, shapeKind: "line", fillColor: "#2f7bff" })[0]).toMatchObject({ fill: null });
  });

  it("strokes a drawing with round joins as a smoothed curve, a highlighter wide, see-through and multiplied", () => {
    expect(markPaint(greenInk)[0]).toMatchObject({ pathData: expect.stringContaining("C"), stroke: { lineJoin: "round", width: 3 } });
    expect(markPaint({ ...greenInk, brush: "highlighter" })[0]).toMatchObject({
      stroke: { width: 15, opacity: 0.4 },
      blendMode: "multiply",
    });
  });
});

describe("mark bounds", () => {
  it("measures each type from its own geometry", () => {
    expect(markBounds(blueBox)).toEqual({ width: 120, height: 50 });
    expect(markBounds(greenInk)).toEqual({ width: 40, height: 10 });
  });
});
