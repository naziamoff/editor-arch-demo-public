import { describe, expect, it } from "vitest";
import { nextQuarterTurn, turnedSize, turnTransform } from "./page-turn";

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
