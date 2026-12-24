import { expect, it } from "vitest";
import { nextFocusIndex } from "./grid-focus";

it("moves along a row with ← and →, and between rows with ↑ and ↓", () => {
  expect(nextFocusIndex(4, "ArrowRight", 4, 10)).toBe(5);
  expect(nextFocusIndex(4, "ArrowLeft", 4, 10)).toBe(3);
  expect(nextFocusIndex(5, "ArrowDown", 4, 10)).toBe(9);
  expect(nextFocusIndex(5, "ArrowUp", 4, 10)).toBe(1);
});

it("stops at the edges and goes to the ends with Home and End", () => {
  expect(nextFocusIndex(0, "ArrowLeft", 4, 10)).toBeNull();
  expect(nextFocusIndex(7, "ArrowDown", 4, 10)).toBeNull();
  expect(nextFocusIndex(6, "Home", 4, 10)).toBe(0);
  expect(nextFocusIndex(2, "End", 4, 10)).toBe(9);
});

it("ignores other keys", () => {
  expect(nextFocusIndex(2, "Enter", 4, 10)).toBeNull();
});
