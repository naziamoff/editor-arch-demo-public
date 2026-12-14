import type { PageObject } from "@editor/document/model/primitive";

/** Lower layers first; the sort is stable, so within a layer the document's order holds. */
export function orderPageObjectList(objectList: PageObject[], layerOf: (pageObject: PageObject) => number): PageObject[] {
  return [...objectList].sort((firstObject, secondObject) => layerOf(firstObject) - layerOf(secondObject));
}
