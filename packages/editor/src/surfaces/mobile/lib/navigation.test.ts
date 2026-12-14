import { expect, it } from "vitest";
import { featureIdListOf } from "@/shared/lib/testing/feature-id-list-of";
import { mobileFeatureList } from "./feature-list";
import { mobileNavigation } from "./navigation";

it("places only features the surface has: their layers and host flags come from the feature list", () => {
  const featureIdSet = new Set(mobileFeatureList.map((feature) => feature.id));

  expect(featureIdListOf(mobileNavigation).filter((id) => !featureIdSet.has(id))).toEqual([]);
});

it("places every tool the surface has: a tool missing from the navigation could never be picked", () => {
  const placedIdSet = new Set(featureIdListOf(mobileNavigation));
  const toolIdList = mobileFeatureList.flatMap((feature) => ("tool" in feature ? [feature.id] : []));

  expect(toolIdList.filter((id) => !placedIdSet.has(id))).toEqual([]);
});
