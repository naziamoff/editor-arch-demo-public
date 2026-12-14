import { rotateMark } from "@editor/document/model/mark-rule";
import type { PageObject } from "@editor/document/model/primitive";

/** How far the object is turned, in degrees clockwise about its box's centre; text never is. */
export function rotationOf(pageObject: PageObject): number {
  return pageObject.type === "text" ? 0 : (pageObject.rotation ?? 0);
}

/** The object as `rotate-mark-object` will leave it, for a preview while it is being turned. Text comes back as it was. */
export function rotatePageObject(pageObject: PageObject, rotation: number): PageObject {
  return pageObject.type === "text" ? pageObject : rotateMark(pageObject, rotation);
}
