import { resizeMark } from "@editor/document/model/mark-rule";
import type { ObjectFrame, PageObject } from "@editor/document/model/primitive";

/**
 * The object as `resize-mark-object` will leave it, for a preview while its handles are dragged. The core does the
 * scaling, so the preview and the stored mark agree. Text is not resized: it comes back as it was.
 */
export function resizePageObject(pageObject: PageObject, frame: ObjectFrame): PageObject {
  return pageObject.type === "text" ? pageObject : resizeMark(pageObject, frame);
}
