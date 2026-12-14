import { expect, it } from "vitest";
import { nextFunctionalIndex } from "./next-functional-index";

it("moves to the neighbour and wraps round at the ends", () => {
  expect(nextFunctionalIndex(0, 2, "ArrowDown")).toBe(1);
  expect(nextFunctionalIndex(1, 2, "ArrowDown")).toBe(0);
  expect(nextFunctionalIndex(0, 2, "ArrowUp")).toBe(1);
  expect(nextFunctionalIndex(1, 3, "Home")).toBe(0);
  expect(nextFunctionalIndex(0, 3, "End")).toBe(2);
});

it("ignores other keys and an empty rail", () => {
  expect(nextFunctionalIndex(0, 2, "ArrowLeft")).toBeNull();
  expect(nextFunctionalIndex(0, 0, "ArrowDown")).toBeNull();
});
