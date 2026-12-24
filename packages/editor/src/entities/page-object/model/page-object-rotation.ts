import { rotateMark } from "@editor/document/model/mark-rule";
import type { ObjectBounds, PageObject, Point } from "@editor/document/model/primitive";

/**
 * How far the object is turned, in degrees clockwise about `turnPivotOf`: a mark about its box's centre, text about
 * its top-left corner as read.
 */
export function rotationOf(pageObject: PageObject): number {
  return pageObject.rotation ?? 0;
}

/**
 * The point the object turns about, in page units. Text turns about where it starts, so it does not shift as it
 * grows; a mark about its box's centre.
 */
export function turnPivotOf(pageObject: PageObject, bounds: ObjectBounds): Point {
  if (pageObject.type === "text") return pageObject.position;

  return { x: pageObject.position.x + bounds.width / 2, y: pageObject.position.y + bounds.height / 2 };
}

/** The centre of the object's box as it is drawn on the page, turned with the object. */
export function turnedCentreOf(pageObject: PageObject, bounds: ObjectBounds): Point {
  const pivot = turnPivotOf(pageObject, bounds);
  const dx = pageObject.position.x + bounds.width / 2 - pivot.x;
  const dy = pageObject.position.y + bounds.height / 2 - pivot.y;
  const radians = (rotationOf(pageObject) * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return { x: pivot.x + dx * cos - dy * sin, y: pivot.y + dx * sin + dy * cos };
}

/** The object as `rotate-mark-object` will leave it, for a preview while it is being turned. Text comes back as it was. */
export function rotatePageObject(pageObject: PageObject, rotation: number): PageObject {
  return pageObject.type === "text" ? pageObject : rotateMark(pageObject, rotation);
}
