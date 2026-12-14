/**
 * How a signature looks: vector paths the editor draws on screen and the writer paints into the PDF, so the export
 * matches the screen at any zoom. A signature is drawn once in a box of its own (`width` × `height`) and placed
 * scaled: lines drawn by hand stay lines (stroked), ink traced from typed or uploaded letters stays outlines (filled).
 */

import { inkPathData } from "./ink-path";
import type { Point } from "./shape-path";

export interface SignatureStrokeInput {
  /** In the drawing's own units. */
  pointList: readonly Point[];
  width: number;
}

export interface SignatureDrawingInput {
  width: number;
  height: number;
  strokeList: readonly SignatureStrokeInput[];
  /** Closed outlines, an outer edge one way round and a hole the other, so a non-zero fill keeps the holes open. */
  outlineList: readonly (readonly Point[])[];
}

export interface SignaturePathSet {
  strokeList: { pathData: string; width: number }[];
  /** Every outline in one path, filled with the non-zero rule; empty when there are none. */
  outlinePathData: string;
}

function fmt(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** How much the drawing grows to fill the box, proportions kept. */
export function signatureScale(drawing: { width: number; height: number }, box: { width: number; height: number }): number {
  if (drawing.width <= 0 || drawing.height <= 0) return 1;

  return Math.min(box.width / drawing.width, box.height / drawing.height);
}

/**
 * A closed, smoothed curve round a polygon: each corner is a control point and the curve passes through the
 * midpoints of the sides. Written with `C`, as `inkPathData` is, so pdf-lib draws the same curve as the screen.
 */
export function closedCurvePathData(pointList: readonly Point[]): string {
  const count = pointList.length;

  if (count < 3) return "";

  const at = (index: number) => pointList[((index % count) + count) % count] as Point;
  const midpoint = (index: number) => ({ x: (at(index).x + at(index + 1).x) / 2, y: (at(index).y + at(index + 1).y) / 2 });
  const start = midpoint(count - 1);
  let current = start;
  let pathData = `M${fmt(start.x)} ${fmt(start.y)}`;

  for (let index = 0; index < count; index += 1) {
    const control = at(index);
    const end = midpoint(index);
    const toward = (from: Point) => ({ x: from.x + ((control.x - from.x) * 2) / 3, y: from.y + ((control.y - from.y) * 2) / 3 });
    const first = toward(current);
    const second = toward(end);

    pathData += `C${fmt(first.x)} ${fmt(first.y)} ${fmt(second.x)} ${fmt(second.y)} ${fmt(end.x)} ${fmt(end.y)}`;
    current = end;
  }

  return `${pathData}Z`;
}

/** The signature's paths fitted into `box`, with `origin` as the box's top-left corner. */
export function signaturePathSet(
  drawing: SignatureDrawingInput,
  box: { width: number; height: number },
  origin: Point = { x: 0, y: 0 },
): SignaturePathSet {
  const scale = signatureScale(drawing, box);
  const place = (point: Point) => ({ x: origin.x + point.x * scale, y: origin.y + point.y * scale });

  return {
    strokeList: drawing.strokeList.map((stroke) => ({
      pathData: inkPathData(stroke.pointList.map(place)),
      width: Math.round(stroke.width * scale * 100) / 100,
    })),
    outlinePathData: drawing.outlineList.map((outline) => closedCurvePathData(outline.map(place))).join(""),
  };
}
