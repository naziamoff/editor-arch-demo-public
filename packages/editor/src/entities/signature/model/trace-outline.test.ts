import { describe, expect, it } from "vitest";
import { signedArea, simplifyOutline, traceInk, traceOutlineList } from "./trace-outline";

/** A bitmap from rows of "#" (ink) and "." (blank). */
function bitmap(rowList: string[]) {
  const height = rowList.length;
  const width = rowList[0]?.length ?? 0;
  const mask = new Uint8Array(width * height);

  rowList.forEach((row, y) => [...row].forEach((cell, x) => (mask[y * width + x] = cell === "#" ? 1 : 0)));

  return { mask, width, height };
}

describe("traceOutlineList", () => {
  it("walks a block of ink clockwise, keeping only its corners", () => {
    const { mask, width, height } = bitmap(["....", ".##.", ".##.", "...."]);
    const [outline, ...rest] = traceOutlineList(mask, width, height);

    expect(rest).toEqual([]);
    expect(outline).toHaveLength(4);
    expect(new Set(outline?.map(({ x, y }) => `${x},${y}`))).toEqual(new Set(["1,1", "3,1", "3,3", "1,3"]));
    expect(signedArea(outline ?? [])).toBeGreaterThan(0);
  });

  it("walks a hole the other way round, so a non-zero fill leaves it open", () => {
    const { mask, width, height } = bitmap(["###", "#.#", "###"]);
    const outlineList = traceOutlineList(mask, width, height);
    const areaList = outlineList.map(signedArea).sort((a, b) => a - b);

    expect(areaList).toEqual([-2, 18]);
  });

  it("keeps pixels that touch only at a corner apart", () => {
    const { mask, width, height } = bitmap(["#.", ".#"]);

    expect(traceOutlineList(mask, width, height)).toHaveLength(2);
  });

  it("finds nothing in a blank bitmap", () => {
    const { mask, width, height } = bitmap(["...", "..."]);

    expect(traceOutlineList(mask, width, height)).toEqual([]);
  });
});

describe("simplifyOutline", () => {
  it("turns a pixel staircase into a slanted side", () => {
    const staircase = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 3, y: 2 },
      { x: 3, y: 3 },
      { x: 0, y: 3 },
    ];

    expect(simplifyOutline(staircase, 1)).toEqual([{ x: 0, y: 0 }, { x: 3, y: 3 }, { x: 0, y: 3 }]);
  });
});

describe("traceInk", () => {
  it("leaves out specks smaller than the minimum area", () => {
    const { mask, width, height } = bitmap(["#.....", "......", "..###.", "..###.", "..###."]);

    expect(traceInk(mask, width, height, { tolerance: 0.5, minArea: 2 })).toHaveLength(1);
  });
});
