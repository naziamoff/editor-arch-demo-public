export type PageId = string;
export type ObjectId = string;

/**
 * How far a page is turned clockwise when shown, in degrees: the file's /Rotate. Page units and points do not turn
 * with it: they stay in the page's own box, so what lies on a page turns along with it.
 */
export type PageTurn = 0 | 90 | 180 | 270;

/** In page units, view space: the origin at the page's top-left corner, y growing down. */
export interface Point {
  x: number;
  y: number;
}

export interface ObjectBounds {
  width: number;
  height: number;
}
