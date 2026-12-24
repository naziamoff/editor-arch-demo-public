import { expect, it } from "vitest";
import { featureIdListOf } from "@/shared/lib/testing/feature-id-list-of";
import { desktopFeatureList } from "./feature-list";
import { desktopNavigation } from "./navigation";

it("places only features the surface has: their layers and host flags come from the feature list", () => {
  const featureIdSet = new Set(desktopFeatureList.map((feature) => feature.id));

  expect(featureIdListOf(desktopNavigation).filter((id) => !featureIdSet.has(id))).toEqual([]);
});

it("places every tool the surface has: a tool missing from the navigation could never be picked", () => {
  const placedIdSet = new Set(featureIdListOf(desktopNavigation));
  const toolIdList = desktopFeatureList.flatMap((feature) => ("tool" in feature ? [feature.id] : []));

  expect(toolIdList.filter((id) => !placedIdSet.has(id))).toEqual([]);
});

it("places every page action and page move the surface has: one missing from the navigation would never show", () => {
  const placedIdSet = new Set(featureIdListOf(desktopNavigation));
  const pageActionIdList = desktopFeatureList.flatMap((feature) =>
    "PageAction" in feature || "usePageMove" in feature ? [feature.id] : [],
  );

  expect(pageActionIdList.filter((id) => !placedIdSet.has(id))).toEqual([]);
});
