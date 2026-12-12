import type { ReactNode } from "react";
import type { ObjectBounds, PageObject, PageObjectOfType, PageObjectType } from "@editor/document/model/primitive";

/**
 * How the editor shows one object type. The page and the thumbnails read it from the registry and hold no branch
 * by type. Methods, not function properties: an entry for one type then also fits `PageObjectTypeEntry<PageObject>`.
 */
export interface PageObjectTypeEntry<O extends PageObject> {
  /**
   * Objects of a lower layer are drawn first; within a layer, in the document's order, so the latest mark is on top.
   * Text is above the marks so it stays clickable through a highlight or a filled box.
   */
  layer: number;
  /** Class of the object's box on the page, next to the page's own: how the box looks and takes the pointer. */
  boxClassName: string | undefined;
  /** What the box holds. Text holds nothing: the canvas draws it, the box is only its click target. */
  renderOnPage(pageObject: O): ReactNode;
  /** The object on a page thumbnail, placed in page units. */
  renderOnThumbnail(pageObject: O): ReactNode;
  /** The box's size until the writer has measured the object. */
  initialBounds(pageObject: O): ObjectBounds;
}

/** One entry per object type: a type without an entry fails to compile. */
export type PageObjectTypeRegistry = { readonly [T in PageObjectType]: PageObjectTypeEntry<PageObjectOfType<T>> };
