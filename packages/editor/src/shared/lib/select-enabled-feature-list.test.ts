import { expect, it } from "vitest";
import { selectEnabledFeatureList } from "./select-enabled-feature-list";

const featureList = [{ id: "add-text" }, { id: "history" }];

it("keeps every feature when the host passes no flags", () => {
  expect(selectEnabledFeatureList(featureList, {})).toEqual(featureList);
});

it("drops the feature the host switched off", () => {
  expect(selectEnabledFeatureList(featureList, { "add-text": false })).toEqual([{ id: "history" }]);
});
