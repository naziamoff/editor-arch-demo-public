import type { ObjectId } from "@editor/document/model/primitive";

/** Closer than this to the scroll area's top or bottom, in pixels, and the object counts as out of view. */
const EDGE_MARGIN_PX = 80;

/**
 * Scrolls the editor so the object is in the middle of its scroll area, unless it is already well inside it.
 * Smooth unless the user asked for less motion. Looks for the object inside `scope`, this editor's surface.
 */
export function bringObjectIntoView(scope: ParentNode, objectId: ObjectId): void {
  const objectElement = scope.querySelector<HTMLElement>(`[data-object-id="${objectId}"]`);
  const scroller = objectElement?.closest<HTMLElement>("[data-page-scroller]");

  if (objectElement === null || objectElement === undefined || scroller === null || scroller === undefined) return;

  const box = objectElement.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  const isWellInside =
    box.top >= view.top + EDGE_MARGIN_PX && box.bottom <= view.bottom - EDGE_MARGIN_PX && box.left >= view.left && box.right <= view.right;

  if (isWellInside) return;

  const isReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

  objectElement.scrollIntoView({ block: "center", inline: "nearest", behavior: isReducedMotion ? "auto" : "smooth" });
}
