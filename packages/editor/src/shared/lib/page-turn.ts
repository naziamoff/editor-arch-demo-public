import type { PageTurn, Point } from "@editor/document/model/primitive";

export interface BoxSize {
  width: number;
  height: number;
}

/** The box a page takes once turned: a quarter turn swaps its sides. */
export function turnedSize({ width, height }: BoxSize, turn: PageTurn): BoxSize {
  return turn === 90 || turn === 270 ? { width: height, height: width } : { width, height };
}

/**
 * The CSS transform that shows a box of `size`, laid from its top-left corner, turned clockwise by `turn` and still
 * filling the top-left of its turned box: the turn about the corner, then a shift back into place.
 */
export function turnTransform({ width, height }: BoxSize, turn: PageTurn): string | undefined {
  switch (turn) {
    case 0:
      return undefined;
    case 90:
      return `translate(${height}px, 0px) rotate(90deg)`;
    case 180:
      return `translate(${width}px, ${height}px) rotate(180deg)`;
    case 270:
      return `translate(0px, ${width}px) rotate(270deg)`;
  }
}

/** The turn after one more quarter turn clockwise. */
export function nextQuarterTurn(turn: PageTurn): PageTurn {
  return ((turn + 90) % 360) as PageTurn;
}

/*
 * A turned page is shown turned, but what lies on it stays in the page's own, unturned units. "Shown" points are in
 * page units too, measured on the page as it is shown: from the top-left corner of its turned box, x right, y down.
 * Turned clockwise by a quarter, the page's top-left corner goes to the shown top-right: (x, y) shows at (height − y, x).
 */

/** Where a point of the page shows on the turned page. */
export function shownPointOf({ x, y }: Point, { width, height }: BoxSize, turn: PageTurn): Point {
  switch (turn) {
    case 0:
      return { x, y };
    case 90:
      return { x: height - y, y: x };
    case 180:
      return { x: width - x, y: height - y };
    case 270:
      return { x: y, y: width - x };
  }
}

/** The point of the page under a point of the turned page as shown: the reverse of `shownPointOf`. */
export function pagePointOf({ x, y }: Point, { width, height }: BoxSize, turn: PageTurn): Point {
  switch (turn) {
    case 0:
      return { x, y };
    case 90:
      return { x: y, y: height - x };
    case 180:
      return { x: width - x, y: height - y };
    case 270:
      return { x: width - y, y: x };
  }
}

/** A move seen on the turned page, as a move on the page: a drag to the right of a page turned 90° goes up the page. */
export function pageVectorOf({ x, y }: Point, turn: PageTurn): Point {
  switch (turn) {
    case 0:
      return { x, y };
    case 90:
      return { x: y, y: -x };
    case 180:
      return { x: -x, y: -y };
    case 270:
      return { x: -y, y: x };
  }
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A box of the page and its turn about the box's centre, in degrees clockwise, as a mark has. */
export interface TurnedBox {
  position: Point;
  width: number;
  height: number;
  rotation?: number;
}

function isQuarterSideways(rotation: number | undefined): boolean {
  const angle = (((rotation ?? 0) % 360) + 360) % 360;

  return angle === 90 || angle === 270;
}

/** The box a box turned by quarters about its centre takes on the page; a box turned otherwise keeps its own. */
export function footprintOf({ position, width, height, rotation }: TurnedBox): Box {
  if (!isQuarterSideways(rotation)) return { x: position.x, y: position.y, width, height };

  return { x: position.x + (width - height) / 2, y: position.y + (height - width) / 2, width: height, height: width };
}

/** The box a box of the page takes on the turned page as shown. A quarter turn keeps boxes square to the page. */
export function shownBoxOf(box: Box, pageSize: BoxSize, turn: PageTurn): Box {
  const first = shownPointOf({ x: box.x, y: box.y }, pageSize, turn);
  const second = shownPointOf({ x: box.x + box.width, y: box.y + box.height }, pageSize, turn);

  return {
    x: Math.min(first.x, second.x),
    y: Math.min(first.y, second.y),
    width: Math.abs(second.x - first.x),
    height: Math.abs(second.y - first.y),
  };
}

/** The box of the page under a box drawn on the turned page as shown: the reverse of `shownBoxOf`. */
export function pageBoxOf(box: Box, pageSize: BoxSize, turn: PageTurn): Box {
  const first = pagePointOf({ x: box.x, y: box.y }, pageSize, turn);
  const second = pagePointOf({ x: box.x + box.width, y: box.y + box.height }, pageSize, turn);

  return {
    x: Math.min(first.x, second.x),
    y: Math.min(first.y, second.y),
    width: Math.abs(second.x - first.x),
    height: Math.abs(second.y - first.y),
  };
}

/**
 * The turn, in degrees clockwise, that makes something put on the page stand upright as the page is shown: a
 * signature put on a page turned 90° is turned 270° on the page, so the two turns cancel out.
 */
export function uprightRotationOf(turn: PageTurn): number {
  return (360 - turn) % 360;
}

/**
 * The CSS transform for something drawn on a turned page that must read upright on the screen, like a cursor tip:
 * the page's turn undone about the element's origin, then `rest`, which is then along the screen's axes.
 */
export function uprightTransformOf(turn: PageTurn, rest: string): string {
  return turn === 0 ? rest : `rotate(${-turn}deg) ${rest}`;
}

/**
 * The point `offset` away from `start` in the frame of something turned `degrees` clockwise about `start`: the next
 * line of text turned 90° lies to the left of the first, not below it.
 */
export function pointAlongTurn(start: Point, offset: Point, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  // Rounded, so a quarter turn gives whole numbers and not 1e-15 crumbs.
  const cos = Math.round(Math.cos(radians) * 1e9) / 1e9;
  const sin = Math.round(Math.sin(radians) * 1e9) / 1e9;

  return { x: start.x + offset.x * cos - offset.y * sin, y: start.y + offset.x * sin + offset.y * cos };
}
