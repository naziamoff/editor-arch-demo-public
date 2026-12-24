import { expect, it } from "vitest";
import { selectEnabledFeatureList, toUsePageMove } from "./select-enabled-feature-list";

const featureList = [{ id: "add-text" }, { id: "history" }];

it("keeps every feature when the host passes no flags", () => {
  expect(selectEnabledFeatureList(featureList, {})).toEqual(featureList);
});

it("drops the feature the host switched off", () => {
  expect(selectEnabledFeatureList(featureList, { "add-text": false })).toEqual([{ id: "history" }]);
});

it("takes how pages move from the feature that moves them, and gives none without it", () => {
  const usePageMove = () => async () => {};

  expect(toUsePageMove([...featureList, { id: "move-pages", usePageMove }])).toBe(usePageMove);
  expect(toUsePageMove(featureList)).toBeNull();
});
