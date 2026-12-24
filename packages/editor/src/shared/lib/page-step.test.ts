import { expect, it } from "vitest";
import { orderWithMoved } from "@/shared/lib/page-order";
import { beforePageIdForStep } from "./page-step";

const order = ["a", "b", "c", "d", "e"];
const moved = (pageId: string, step: number) => {
  const beforePageId = beforePageIdForStep(order, pageId, step);

  return beforePageId === undefined ? undefined : orderWithMoved(order, [pageId], beforePageId);
};

it("moves the page the given number of places either way", () => {
  expect(moved("b", 1)).toEqual(["a", "c", "b", "d", "e"]);
  expect(moved("d", -1)).toEqual(["a", "b", "d", "c", "e"]);
  expect(moved("b", 3)).toEqual(["a", "c", "d", "e", "b"]);
  expect(moved("d", -3)).toEqual(["d", "a", "b", "c", "e"]);
});

it("stops at the edge: a longer step goes as far as there is room, and none is left at the edge itself", () => {
  expect(moved("d", 3)).toEqual(["a", "b", "c", "e", "d"]);
  expect(moved("e", 1)).toBeUndefined();
  expect(moved("a", -3)).toBeUndefined();
});
