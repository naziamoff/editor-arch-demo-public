import type { InkBrush, InkFields, Point } from "@editor/document/model/primitive";
import { placeInkPoints } from "@editor/geometry/ink-path";
import { MIN_POINT_DISTANCE, type DrawSettings } from "../config/draw-config";

/** Adds a point to the stroke being drawn unless it is too close to the last one to matter. */
export function appendPoint(pointList: Point[], point: Point): Point[] {
  const last = pointList.at(-1);

  if (last !== undefined && Math.hypot(point.x - last.x, point.y - last.y) < MIN_POINT_DISTANCE) {
    return pointList;
  }

  return [...pointList, point];
}

/** The finished stroke as a page object's fields: its box's corner and the points relative to it. */
export function buildInkFields(brush: InkBrush, settings: DrawSettings, pagePointList: Point[]): InkFields {
  return {
    ...placeInkPoints(pagePointList),
    brush,
    color: settings.color,
    width: settings.width,
    opacity: settings.opacity,
  };
}
