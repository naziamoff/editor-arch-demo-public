import type { Point } from "@editor/document/model/primitive";
import { normalizeDegrees } from "@editor/geometry/rotation";

/** With Shift the turn goes in steps of this many degrees. */
export const SNAP_STEP_DEGREES = 15;

/** Where the pointer is seen from the centre, in degrees clockwise from straight up: where the turn handle sits. */
export function pointerAngle(center: Point, pointer: Point): number {
  return normalizeDegrees((Math.atan2(pointer.y - center.y, pointer.x - center.x) * 180) / Math.PI + 90);
}

/**
 * The turn while the handle is dragged: the start turn plus how far the pointer went round the centre, so grabbing
 * the handle off its middle does not make the object jump. Whole degrees; with `snap`, steps of 15°.
 */
export function rotationAt(startRotation: number, startPointerAngle: number, currentPointerAngle: number, snap: boolean): number {
  const rotation = startRotation + currentPointerAngle - startPointerAngle;
  const step = snap ? SNAP_STEP_DEGREES : 1;

  return normalizeDegrees(Math.round(rotation / step) * step);
}
