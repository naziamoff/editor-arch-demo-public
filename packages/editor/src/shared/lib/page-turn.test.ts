import { describe, expect, it } from "vitest";
import {
  nextQuarterTurn,
  pageBoxOf,
  pagePointOf,
  pageVectorOf,
  pointAlongTurn,
  shownBoxOf,
  shownPointOf,
  turnedSize,
  turnTransform,
  uprightRotationOf,
} from "./page-turn";

/** Where CSS puts a box's corner under `transform` (origin at the box's top-left): rotate first, then translate. */
function place(transform: string | undefined, x: number, y: number): [number, number] {
  if (transform === undefined) return [x, y];

  const [, tx = "0", ty = "0", angle = "0"] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\) rotate\((\d+)deg\)/.exec(transform) ?? [];
  const radians = (Number(angle) * Math.PI) / 180;
  const cos = Math.round(Math.cos(radians));
  const sin = Math.round(Math.sin(radians));

  return [x * cos - y * sin + Number(tx), x * sin + y * cos + Number(ty)];
}

describe("page turn", () => {
  const size = { width: 400, height: 600 };

  it("swaps the sides of the box on a quarter turn only", () => {
    expect(turnedSize(size, 0)).toEqual(size);
    expect(turnedSize(size, 90)).toEqual({ width: 600, height: 400 });
    expect(turnedSize(size, 180)).toEqual(size);
    expect(turnedSize(size, 270)).toEqual({ width: 600, height: 400 });
  });

  it("keeps the turned page inside its turned box, with the page's top-left corner where the turn takes it", () => {
    for (const turn of [0, 90, 180, 270] as const) {
      const box = turnedSize(size, turn);
      const transform = turnTransform(size, turn);
      const cornerList = [place(transform, 0, 0), place(transform, 400, 0), place(transform, 0, 600), place(transform, 400, 600)];

      expect(Math.min(...cornerList.map(([x]) => x))).toBe(0);
      expect(Math.min(...cornerList.map(([, y]) => y))).toBe(0);
      expect(Math.max(...cornerList.map(([x]) => x))).toBe(box.width);
      expect(Math.max(...cornerList.map(([, y]) => y))).toBe(box.height);
    }
    // A quarter turn clockwise brings the page's top-left corner to the top-right.
    expect(place(turnTransform(size, 90), 0, 0)).toEqual([600, 0]);
  });

  it("goes round in quarter turns", () => {
    expect([0, 90, 180, 270].map((turn) => nextQuarterTurn(turn as 0 | 90 | 180 | 270))).toEqual([90, 180, 270, 0]);
  });
});

describe("points, moves and boxes between the page and the turned page as shown", () => {
  const pageSize = { width: 600, height: 800 };
  const turnList = [0, 90, 180, 270] as const;

  it("shows a point where the CSS turn puts it", () => {
    const point = { x: 100, y: 30 };

    for (const turn of turnList) {
      const [x, y] = place(turnTransform(pageSize, turn), point.x, point.y);

      expect(shownPointOf(point, pageSize, turn)).toEqual({ x: Math.round(x), y: Math.round(y) });
    }
  });

  it("finds the page point back under a shown point, whatever the turn", () => {
    for (const turn of turnList) {
      expect(pagePointOf(shownPointOf({ x: 100, y: 30 }, pageSize, turn), pageSize, turn)).toEqual({ x: 100, y: 30 });
    }
  });

  it("turns a move on the screen into the move on the page", () => {
    expect(pageVectorOf({ x: 10, y: 0 }, 90)).toEqual({ x: 0, y: -10 });
    expect(pageVectorOf({ x: 10, y: 0 }, 180)).toEqual({ x: -10, y: -0 });
    expect(pageVectorOf({ x: 10, y: 0 }, 270)).toEqual({ x: -0, y: 10 });

    for (const turn of turnList) {
      const start = shownPointOf({ x: 100, y: 30 }, pageSize, turn);
      const end = shownPointOf({ x: 140, y: 10 }, pageSize, turn);

      expect(pageVectorOf({ x: end.x - start.x, y: end.y - start.y }, turn)).toEqual({ x: 40, y: -20 });
    }
  });

  it("shows a box as a box, its sides swapped by a quarter turn, and finds it back", () => {
    const box = { x: 100, y: 30, width: 200, height: 50 };

    expect(shownBoxOf(box, pageSize, 90)).toEqual({ x: 720, y: 100, width: 50, height: 200 });
    expect(shownBoxOf(box, pageSize, 180)).toEqual({ x: 300, y: 720, width: 200, height: 50 });

    for (const turn of turnList) expect(pageBoxOf(shownBoxOf(box, pageSize, turn), pageSize, turn)).toEqual(box);
  });

  it("turns what is put on a turned page back by the page's turn, so it stands upright", () => {
    expect(turnList.map(uprightRotationOf)).toEqual([0, 270, 180, 90]);
  });
});

describe("pointAlongTurn", () => {
  it("steps along the frame of something turned about its start", () => {
    expect(pointAlongTurn({ x: 10, y: 20 }, { x: 0, y: 13 }, 0)).toEqual({ x: 10, y: 33 });
    expect(pointAlongTurn({ x: 10, y: 20 }, { x: 0, y: 13 }, 90)).toEqual({ x: -3, y: 20 });
    expect(pointAlongTurn({ x: 10, y: 20 }, { x: 0, y: 13 }, 270)).toEqual({ x: 23, y: 20 });
  });
});
