import type { PageTurn, Point } from "@editor/document/model/primitive";
import { uprightRotationOf } from "@/shared/lib/page-turn";
import { placedSize } from "./build-drawing";

export interface PlacedBox {
  position: Point;
  width: number;
  height: number;
  /** On a turned page, the turn that makes the signature stand upright as the page is shown; left out on others. */
  rotation?: number;
}

export interface PlacementPage {
  width: number;
  height: number;
  /** How the page is turned as shown; 0 when left out. */
  turn?: PageTurn;
}

/**
 * Where a signature lands for a click: `height` tall on the screen with its proportions kept, upright as the page is
 * shown, centred on the point and kept inside the page. On a page turned a quarter its box stands across the page,
 * so it is kept inside by its height along the page's width.
 */
export function placeAt(drawing: { width: number; height: number }, point: Point, height: number, page: PlacementPage): PlacedBox {
  const size = placedSize(drawing, height);
  const turn = page.turn ?? 0;
  const isSideways = turn === 90 || turn === 270;
  const footprint = isSideways ? { width: size.height, height: size.width } : size;
  const round = (value: number) => Math.round(value * 100) / 100;
  const clamp = (value: number, max: number) => Math.min(Math.max(0, value), Math.max(0, max));
  const centerX = clamp(point.x - footprint.width / 2, page.width - footprint.width) + footprint.width / 2;
  const centerY = clamp(point.y - footprint.height / 2, page.height - footprint.height) + footprint.height / 2;
  const rotation = uprightRotationOf(turn);

  return {
    position: { x: round(centerX - size.width / 2), y: round(centerY - size.height / 2) },
    ...size,
    ...(rotation === 0 ? {} : { rotation }),
  };
}
