import type { ReactNode } from "react";
import type { ObjectBounds, PageObject, PageObjectOfType, PageObjectType } from "@editor/document/model/primitive";

/**
 * How the editor shows one object type. The page and the thumbnails read it from the registry (`usePageObjectTypeOf`)
 * and hold no branch by type. Methods, not function properties: an entry for one type then also fits `PageObjectTypeEntry<PageObject>`.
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
  /**
   * How the selection handles resize the object: freely, or keeping its proportions (only the corners then).
   * Null when it is not resized by handles: text takes its size from its font.
   */
  resizeMode: PageObjectResizeMode | null;
  /** Whether the selection shows a handle to turn the object. Text and highlights lie along the page's lines, so no. */
  rotatable: boolean;
}

export type PageObjectResizeMode = "free" | "keep-ratio";

/**
 * What the slice that draws an object type gives: everything but its layer. Which type is drawn above which is a
 * question about all types together, so the app's registry sets the layers.
 */
export type PageObjectTypeLook<O extends PageObject> = Omit<PageObjectTypeEntry<O>, "layer">;

/** One entry per object type: a type without an entry fails to compile. The app builds it and provides it. */
export type PageObjectTypeRegistry = { readonly [T in PageObjectType]: PageObjectTypeEntry<PageObjectOfType<T>> };
