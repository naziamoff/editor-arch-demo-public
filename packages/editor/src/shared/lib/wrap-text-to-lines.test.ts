import { describe, expect, it } from "vitest";
import { availableLineWidth, wrapTextToLines } from "./wrap-text-to-lines";

// Narrow "i" (2) and wide "W" (10) make width-based wrapping differ from character counting.
const measureWidth = (text: string) => [...text].reduce((sum, char) => sum + (char === "i" ? 2 : char === "W" ? 10 : 5), 0);

it("keeps text that fits on one line", () => {
  expect(wrapTextToLines("ab cd", 100, measureWidth)).toEqual(["ab cd"]);
});

it("breaks by measured width, not by character count", () => {
  // "iiii iiii" is 9 chars but only 21 wide; "WWW" is 3 chars but 30 wide, so it gets a line of its own.
  expect(wrapTextToLines("iiii iiii WWW", 30, measureWidth)).toEqual(["iiii iiii", "WWW"]);
});

it("splits a word wider than the line into fitting pieces", () => {
  expect(wrapTextToLines("WWWWW", 25, measureWidth)).toEqual(["WW", "WW", "W"]);
});

it("always puts at least one character on a line", () => {
  expect(wrapTextToLines("WW", 5, measureWidth)).toEqual(["W", "W"]);
});

describe("availableLineWidth", () => {
  const page = { width: 400, height: 600 };

  it("leaves upright text the page's width less where it starts", () => {
    expect(availableLineWidth(page, { x: 100, y: 50 })).toBe(300);
  });

  it("measures turned text along the way it reads, to the page's edge", () => {
    expect(availableLineWidth(page, { x: 100, y: 50 }, 90)).toBe(550);
    expect(availableLineWidth(page, { x: 100, y: 50 }, 180)).toBe(100);
    expect(availableLineWidth(page, { x: 100, y: 50 }, 270)).toBe(50);
  });
});
