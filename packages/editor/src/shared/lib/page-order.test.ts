import { describe, expect, it } from "vitest";
import { isSameOrder, orderWithMoved } from "./page-order";

const order = ["a", "b", "c", "d", "e"];

describe("orderWithMoved", () => {
  it("puts the moving pages together before the given page, in document order", () => {
    expect(orderWithMoved(order, ["d", "b"], "a")).toEqual(["b", "d", "a", "c", "e"]);
  });

  it("puts them at the end when there is no page to stand before", () => {
    expect(orderWithMoved(order, ["a", "c"], null)).toEqual(["b", "d", "e", "a", "c"]);
  });

  it("reads a moving page as the place stands for the next page that stays", () => {
    expect(orderWithMoved(order, ["b", "c"], "b")).toEqual(order);
    expect(orderWithMoved(order, ["b", "e"], "e")).toEqual(["a", "c", "d", "b", "e"]);
  });

  it("gathers scattered pages where the first of them stood", () => {
    expect(orderWithMoved(order, ["b", "d"], "c")).toEqual(["a", "b", "d", "c", "e"]);
  });
});

it("compares orders page by page", () => {
  expect(isSameOrder(order, [...order])).toBe(true);
  expect(isSameOrder(order, ["a", "b", "c", "e", "d"])).toBe(false);
  expect(isSameOrder(order, order.slice(1))).toBe(false);
});
