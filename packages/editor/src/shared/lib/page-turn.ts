import type { PageTurn } from "@editor/document/model/primitive";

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
