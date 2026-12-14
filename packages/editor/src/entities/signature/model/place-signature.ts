import type { Point } from "@editor/document/model/primitive";
import { placedSize } from "./build-drawing";

export interface PlacedBox {
  position: Point;
  width: number;
  height: number;
}

/**
 * Where a signature lands for a click: `height` tall with its proportions kept, centred on the point and kept inside
 * the page.
 */
export function placeAt(drawing: { width: number; height: number }, point: Point, height: number, page: { width: number; height: number }): PlacedBox {
  const size = placedSize(drawing, height);
  const clamp = (value: number, max: number) => Math.round(Math.min(Math.max(0, value), Math.max(0, max)) * 100) / 100;

  return {
    position: { x: clamp(point.x - size.width / 2, page.width - size.width), y: clamp(point.y - size.height / 2, page.height - size.height) },
    ...size,
  };
}
