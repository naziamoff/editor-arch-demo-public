import { expect, it } from "vitest";
import { wrapTextToLines } from "./wrap-text-to-lines";

// Narrow "i" (2) and wide "W" (10) make width-based wrapping differ from character counting.
const measureWidth = async (text: string) => [...text].reduce((sum, char) => sum + (char === "i" ? 2 : char === "W" ? 10 : 5), 0);

it("keeps text that fits on one line", async () => {
  expect(await wrapTextToLines("ab cd", 100, measureWidth)).toEqual(["ab cd"]);
});

it("breaks by measured width, not by character count", async () => {
  // "iiii iiii" is 9 chars but only 21 wide; "WWW" is 3 chars but 30 wide, so it gets a line of its own.
  expect(await wrapTextToLines("iiii iiii WWW", 30, measureWidth)).toEqual(["iiii iiii", "WWW"]);
});

it("splits a word wider than the line into fitting pieces", async () => {
  expect(await wrapTextToLines("WWWWW", 25, measureWidth)).toEqual(["WW", "WW", "W"]);
});

it("always puts at least one character on a line", async () => {
  expect(await wrapTextToLines("WW", 5, measureWidth)).toEqual(["W", "W"]);
});
