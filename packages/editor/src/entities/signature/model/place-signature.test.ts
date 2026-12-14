import { expect, it } from "vitest";
import { placeAt } from "./place-signature";

const page = { width: 420, height: 594 };

it("centres the signature on the click, at the given height with its proportions kept", () => {
  expect(placeAt({ width: 200, height: 50 }, { x: 200, y: 300 }, 44, page)).toEqual({
    position: { x: 112, y: 278 },
    width: 176,
    height: 44,
  });
});

it("keeps it inside the page near an edge", () => {
  expect(placeAt({ width: 200, height: 50 }, { x: 410, y: 5 }, 44, page).position).toEqual({ x: 244, y: 0 });
});
