export interface RectPoint {
  x: number;
  y: number;
}

export interface Rect {
  position: RectPoint;
  width: number;
  height: number;
}

/** The rectangle spanned by two corners, whichever way the pointer went. */
export function toRect(startPoint: RectPoint, endPoint: RectPoint): Rect {
  return {
    position: { x: Math.min(startPoint.x, endPoint.x), y: Math.min(startPoint.y, endPoint.y) },
    width: Math.abs(endPoint.x - startPoint.x),
    height: Math.abs(endPoint.y - startPoint.y),
  };
}

/** Touching edges count, so a zero-size rectangle (a click) hits whatever it lands on. */
export function doRectsIntersect(first: Rect, second: Rect): boolean {
  return (
    first.position.x <= second.position.x + second.width &&
    second.position.x <= first.position.x + first.width &&
    first.position.y <= second.position.y + second.height &&
    second.position.y <= first.position.y + first.height
  );
}

export function inflateRect(rect: Rect, by: number): Rect {
  return {
    position: { x: rect.position.x - by, y: rect.position.y - by },
    width: rect.width + by * 2,
    height: rect.height + by * 2,
  };
}
