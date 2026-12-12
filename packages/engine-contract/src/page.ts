export type PageId = string;
export type ObjectId = string;

/** In page units, view space: the origin at the page's top-left corner, y growing down. */
export interface Point {
  x: number;
  y: number;
}

export interface ObjectBounds {
  width: number;
  height: number;
}
