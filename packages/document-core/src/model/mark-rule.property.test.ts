import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { markBounds, resizeMark, rotateMark } from "./mark-rule";
import type { HighlightObject, InkObject, MarkObject, ObjectFrame, ShapeObject } from "./primitive";

/**
 * Resizing fits a mark into the box the user dragged, and the page draws the mark in the box `markBounds` gives. If
 * the two disagree, the handles and the drawing part ways; these properties hold them together for any mark and box.
 */

// Page units are kept to two decimals by the core, so the box is compared to that precision.
const ROUNDING = 0.011;

const coordArb = fc.integer({ min: 0, max: 600 });
const lengthArb = fc.integer({ min: 1, max: 600 });

const frameArb: fc.Arbitrary<ObjectFrame> = fc.record({
  position: fc.record({ x: coordArb, y: coordArb }),
  width: lengthArb,
  height: lengthArb,
});

const highlightArb: fc.Arbitrary<HighlightObject> = fc.record({
  id: fc.constant("highlight-1"),
  type: fc.constant("highlight"),
  position: fc.record({ x: coordArb, y: coordArb }),
  width: lengthArb,
  height: lengthArb,
  color: fc.constant("#ffff00"),
});

/** A shape as the tool draws it: ends relative to the box's corner, so one end sits on each side; both sides have length. */
const shapeArb: fc.Arbitrary<ShapeObject> = fc
  .record({ width: lengthArb, height: lengthArb, flipX: fc.boolean(), flipY: fc.boolean(), shapeKind: fc.constantFrom("rect", "ellipse", "line", "arrow") })
  .map(({ width, height, flipX, flipY, shapeKind }) => ({
    id: "shape-1",
    type: "shape",
    position: { x: 10, y: 10 },
    shapeKind,
    start: { x: flipX ? width : 0, y: flipY ? height : 0 },
    end: { x: flipX ? 0 : width, y: flipY ? 0 : height },
    strokeColor: "#2f7bff",
    fillColor: null,
    strokeWidth: 2,
    cornerRadius: 0,
  }));

/** A stroke as the draw tool keeps it: points relative to the box's corner, reaching both its right and bottom edges. */
const inkArb: fc.Arbitrary<InkObject> = fc
  .tuple(fc.array(fc.record({ x: coordArb, y: coordArb }), { maxLength: 10 }), lengthArb, lengthArb)
  .map(([pointList, width, height]) => ({
    id: "ink-1",
    type: "ink",
    position: { x: 10, y: 10 },
    brush: "pen",
    pointList: [{ x: width, y: 0 }, ...pointList.map(({ x, y }) => ({ x: Math.min(x, width), y: Math.min(y, height) })), { x: 0, y: height }],
    color: "#16a34a",
    width: 3,
    opacity: 100,
  }));

const markArb: fc.Arbitrary<MarkObject> = fc.oneof(highlightArb, shapeArb, inkArb);

describe("resize", () => {
  it("a resized mark takes exactly the box it was fitted into", async () => {
    await fc.assert(
      fc.property(markArb, frameArb, (mark, frame) => {
        const resized = resizeMark(mark, frame);
        const bounds = markBounds(resized);

        expect(resized.position).toEqual(frame.position);
        expect(Math.abs(bounds.width - frame.width)).toBeLessThan(ROUNDING);
        expect(Math.abs(bounds.height - frame.height)).toBeLessThan(ROUNDING);
      }),
    );
  });

  it("resizing keeps everything but the geometry: type, id, look and turn", async () => {
    await fc.assert(
      fc.property(markArb, frameArb, (mark, frame) => {
        const { id, type, rotation } = resizeMark(mark, frame);

        expect({ id, type, rotation }).toEqual({ id: mark.id, type: mark.type, rotation: mark.rotation });
      }),
    );
  });
});

/** How far apart two angles are on the circle, in degrees: 359.99° and 0° are a hundredth apart. */
function turnDistance(first: number, second: number): number {
  const difference = Math.abs(first - second) % 360;

  return Math.min(difference, 360 - difference);
}

describe("rotate", () => {
  const angleArb = fc.double({ min: -1e4, max: 1e4, noNaN: true });

  it("the angle a mark keeps lies in (0, 360), and a whole turn leaves none", async () => {
    await fc.assert(
      fc.property(markArb, angleArb, (mark, angle) => {
        const rotation = rotateMark(mark, angle).rotation;

        if (rotation !== undefined) {
          expect(rotation).toBeGreaterThan(0);
          expect(rotation).toBeLessThan(360);
        }

        // Within a hundredth of a degree, not exactly: the core rounds the angle to hundredths before it takes whole
        // turns off, so 352.815° and 712.815° (the same angle) can round to 352.81° and 352.82°.
        expect(turnDistance(rotateMark(mark, angle + 360).rotation ?? 0, rotation ?? 0)).toBeLessThanOrEqual(0.01 + 1e-9);
      }),
    );
  });

  it("the last angle wins: turning to one angle and then another is turning to the second", async () => {
    await fc.assert(
      fc.property(markArb, angleArb, angleArb, (mark, first, second) => {
        expect(rotateMark(rotateMark(mark, first), second)).toEqual(rotateMark(mark, second));
      }),
    );
  });
});
