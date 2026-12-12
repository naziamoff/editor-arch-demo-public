import type { InkObject, PageObject, Point } from "@editor/document/model/primitive";
import { distanceToInk, inkAppearance } from "@editor/geometry/ink-path";
import { ERASER_REACH } from "../config/draw-config";

/** The topmost stroke under the eraser at a page point, if any. Only freehand strokes are erased. */
export function findInkAt(objectList: readonly PageObject[], point: Point): InkObject | null {
  for (let index = objectList.length - 1; index >= 0; index -= 1) {
    const pageObject = objectList[index];

    if (pageObject?.type !== "ink") continue;

    const { strokeWidth } = inkAppearance(pageObject.brush, pageObject.width, pageObject.opacity);
    const reach = Math.max(ERASER_REACH, strokeWidth / 2 + 2);

    if (distanceToInk(point, pageObject.pointList, pageObject.position) <= reach) {
      return pageObject;
    }
  }

  return null;
}
