/**
 * Turning a mark about its box's centre. Angles are in degrees, clockwise as seen: view space has y growing down,
 * so this is the plain rotation matrix, and CSS `rotate()` turns the same way. No dependencies.
 */

export interface Point {
  x: number;
  y: number;
}

/** The angle in [0, 360): one turn is no turn. */
export function normalizeDegrees(degrees: number): number {
  const normalized = ((degrees % 360) + 360) % 360;

  return normalized === 360 ? 0 : normalized;
}

/** The point turned by `degrees` about `center`. */
export function rotatePoint(point: Point, center: Point, degrees: number): Point {
  if (degrees === 0) return point;

  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const dx = point.x - center.x;
  const dy = point.y - center.y;

  return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos };
}

/** The centre of a box given by its top-left corner and size: what a mark turns about. */
export function boxCenter(position: Point, size: { width: number; height: number }): Point {
  return { x: position.x + size.width / 2, y: position.y + size.height / 2 };
}
