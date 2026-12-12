import type { PageObject } from "@editor/document/model/primitive";
import { pageObjectTypeOf } from "@/entities/page-object/ui/page-object-type-registry";

/** Lower layers first; the sort is stable, so within a layer the document's order holds. */
export function orderPageObjectList(objectList: PageObject[]): PageObject[] {
  return [...objectList].sort(
    (firstObject, secondObject) => pageObjectTypeOf(firstObject).layer - pageObjectTypeOf(secondObject).layer,
  );
}
