/**
 * How a freehand stroke looks. The editor draws it on screen and the writer paints it into the PDF from the
 * same path and the same brush rules, so the export matches what the user drew.
 */

import type { Point } from "./shape-path";

export type InkBrush = "pen" | "marker" | "highlighter";

export interface InkAppearance {
  /** In page units. */
  strokeWidth: number;
  /** 0–1. */
  opacity: number;
  /** A highlighter multiplies, so the text under it stays readable. */
  blendMode: "normal" | "multiply";
}

/** A marker is wider and slightly see-through; a highlighter is much wider at a fixed 40%, whatever the opacity setting. */
export function inkAppearance(brush: InkBrush, width: number, opacityPercent: number): InkAppearance {
  const opacity = Math.min(100, Math.max(5, opacityPercent)) / 100;
  const round = (value: number) => Math.round(value * 100) / 100;

  switch (brush) {
    case "pen":
      return { strokeWidth: width, opacity, blendMode: "normal" };
    case "marker":
      return { strokeWidth: round(width * 2.4), opacity: round(opacity * 0.9), blendMode: "normal" };
    case "highlighter":
      return { strokeWidth: round(width * 5), opacity: 0.4, blendMode: "multiply" };
  }
}

function fmt(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/**
 * SVG path data through the points, smoothed: each point is a control point and the curve passes through the
 * midpoints between neighbours. A single point leaves a dot. `origin` offsets every point.
 * Each quadratic piece is written as the exact cubic it equals: pdf-lib turns `Q` into an approximate `v`,
 * while `C` maps straight onto the PDF's own curve, so screen and export draw the same line.
 */
export function inkPathData(pointList: readonly Point[], origin: Point = { x: 0, y: 0 }): string {
  const at = (point: Point) => ({ x: origin.x + point.x, y: origin.y + point.y });
  const first = pointList[0];
  const last = pointList.at(-1);

  if (first === undefined || last === undefined) {
    return "";
  }

  const start = at(first);

  if (pointList.length === 1) {
    return `M${fmt(start.x)} ${fmt(start.y)}l0.1 0.1`;
  }

  let pathData = `M${fmt(start.x)} ${fmt(start.y)}`;
  let current = start;

  for (let index = 1; index < pointList.length - 1; index += 1) {
    const control = at(pointList[index] as Point);
    const next = at(pointList[index + 1] as Point);
    const end = { x: (control.x + next.x) / 2, y: (control.y + next.y) / 2 };
    const toward = (from: Point) => ({ x: from.x + ((control.x - from.x) * 2) / 3, y: from.y + ((control.y - from.y) * 2) / 3 });
    const first = toward(current);
    const second = toward(end);

    pathData += `C${fmt(first.x)} ${fmt(first.y)} ${fmt(second.x)} ${fmt(second.y)} ${fmt(end.x)} ${fmt(end.y)}`;
    current = end;
  }

  const end = at(last);

  return `${pathData}L${fmt(end.x)} ${fmt(end.y)}`;
}

/** Splits page points into the top-left corner of their box and the points relative to it. */
export function placeInkPoints(pointList: readonly Point[]): { position: Point; pointList: Point[] } {
  const position = {
    x: Math.min(...pointList.map((point) => point.x)),
    y: Math.min(...pointList.map((point) => point.y)),
  };

  return { position, pointList: pointList.map((point) => ({ x: point.x - position.x, y: point.y - position.y })) };
}

export function inkBounds(pointList: readonly Point[]): { width: number; height: number } {
  return {
    width: Math.max(0, ...pointList.map((point) => point.x)),
    height: Math.max(0, ...pointList.map((point) => point.y)),
  };
}

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared));

  return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy));
}

/** How far a page point is from a stroke's polyline; the points are relative to `origin`. */
export function distanceToInk(point: Point, pointList: readonly Point[], origin: Point): number {
  const local = { x: point.x - origin.x, y: point.y - origin.y };

  if (pointList.length === 1) {
    const only = pointList[0] as Point;

    return Math.hypot(local.x - only.x, local.y - only.y);
  }

  let distance = Number.POSITIVE_INFINITY;

  for (let index = 1; index < pointList.length; index += 1) {
    distance = Math.min(distance, distanceToSegment(local, pointList[index - 1] as Point, pointList[index] as Point));
  }

  return distance;
}
