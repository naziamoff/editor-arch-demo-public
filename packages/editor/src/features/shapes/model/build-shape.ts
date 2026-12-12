import type { Point, ShapeFields, ShapeKind } from "@editor/document/model/primitive";
import { isClosedShape, placeShapeEnds } from "@editor/geometry/shape-path";
import { CLICK_LINE_SIZE, CLICK_SHAPE_SIZE, type ShapeSettings } from "../config/shape-config";

const EIGHTH_TURN = Math.PI / 4;

/**
 * Where a constrained drag ends: a square or a circle for boxes, a line snapped to a multiple of 45°.
 * The drag keeps its direction and its longer side (or its length).
 */
export function constrainEnd(shapeKind: ShapeKind, from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  if (isClosedShape(shapeKind)) {
    const side = Math.max(Math.abs(dx), Math.abs(dy));

    return { x: from.x + side * (dx < 0 ? -1 : 1), y: from.y + side * (dy < 0 ? -1 : 1) };
  }

  const angle = Math.round(Math.atan2(dy, dx) / EIGHTH_TURN) * EIGHTH_TURN;
  const length = Math.hypot(dx, dy);
  const round = (value: number) => Math.round(value * 100) / 100;

  return { x: round(from.x + length * Math.cos(angle)), y: round(from.y + length * Math.sin(angle)) };
}

/** The ends a click without a drag gives, centred on where it landed. */
export function clickEnds(shapeKind: ShapeKind, at: Point): { from: Point; to: Point } {
  if (isClosedShape(shapeKind)) {
    const halfWidth = CLICK_SHAPE_SIZE.width / 2;
    const halfHeight = CLICK_SHAPE_SIZE.height / 2;

    return { from: { x: at.x - halfWidth, y: at.y - halfHeight }, to: { x: at.x + halfWidth, y: at.y + halfHeight } };
  }

  const halfWidth = CLICK_LINE_SIZE.width / 2;
  const halfHeight = CLICK_LINE_SIZE.height / 2;

  return { from: { x: at.x - halfWidth, y: at.y + halfHeight }, to: { x: at.x + halfWidth, y: at.y - halfHeight } };
}

/** The new shape from its two ends and the tool's settings. Lines never get a fill. */
export function buildShapeFields(settings: ShapeSettings, from: Point, to: Point): ShapeFields {
  return {
    ...placeShapeEnds(from, to),
    shapeKind: settings.shapeKind,
    strokeColor: settings.strokeColor,
    fillColor: isClosedShape(settings.shapeKind) ? settings.fillColor : null,
    strokeWidth: settings.strokeWidth,
    cornerRadius: settings.cornerRadius,
  };
}
