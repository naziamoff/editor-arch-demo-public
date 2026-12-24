import type {
  FeatureDefinition,
  EnabledFeatureMap,
  ObjectBarItemEntry,
  ObjectInteractionEntry,
  PageActionEntry,
  PageLayerEntry,
  UsePageMove,
} from "../config/feature-definition";
import { isFeatureEnabled } from "./select-enabled-navigation";

export function selectEnabledFeatureList(
  featureList: readonly FeatureDefinition[],
  enabledFeatureMap: EnabledFeatureMap,
): FeatureDefinition[] {
  return featureList.filter((feature) => isFeatureEnabled(feature, enabledFeatureMap));
}

export function toPageLayerList(featureList: readonly FeatureDefinition[]): PageLayerEntry[] {
  return featureList.flatMap(({ id, PageLayer }) => (PageLayer === undefined ? [] : [{ id, PageLayer }]));
}

export function toObjectInteractionList(featureList: readonly FeatureDefinition[]): ObjectInteractionEntry[] {
  return featureList.flatMap(({ id, useObjectInteraction }) =>
    useObjectInteraction === undefined ? [] : [{ id, useObjectInteraction }],
  );
}

export function toObjectBarItemList(featureList: readonly FeatureDefinition[]): ObjectBarItemEntry[] {
  return featureList.flatMap(({ id, ObjectBarItem }) => (ObjectBarItem === undefined ? [] : [{ id, ObjectBarItem }]));
}

export function toPageActionList(featureList: readonly FeatureDefinition[]): PageActionEntry[] {
  return featureList.flatMap(({ id, PageAction }) => (PageAction === undefined ? [] : [{ id, PageAction }]));
}

/** How pages move, from the first feature that moves them; null when none is on. */
export function toUsePageMove(featureList: readonly FeatureDefinition[]): UsePageMove | null {
  return featureList.find((feature) => feature.usePageMove !== undefined)?.usePageMove ?? null;
}
