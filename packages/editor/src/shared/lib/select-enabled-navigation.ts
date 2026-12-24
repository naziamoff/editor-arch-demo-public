import type { EnabledFeatureMap } from "../config/feature-definition";
import type { FunctionalEntry, NavigationToolEntry } from "../config/navigation";

export function isFeatureEnabled(feature: { id: string }, enabledFeatureMap: EnabledFeatureMap): boolean {
  return enabledFeatureMap[feature.id] !== false;
}

function selectTool(entry: NavigationToolEntry, enabledFeatureMap: EnabledFeatureMap): NavigationToolEntry | null {
  if (entry.kind === "tool") {
    return isFeatureEnabled(entry.feature, enabledFeatureMap) ? entry : null;
  }

  const modeList = entry.modeList.filter((mode) => isFeatureEnabled(mode.feature, enabledFeatureMap));

  return modeList.length === 0 ? null : { ...entry, modeList };
}

/**
 * The navigation as the host left it: tools and page actions whose feature is off go, a tool group keeps the modes
 * still on, and a block left with neither goes from the rail.
 */
export function selectEnabledNavigation(
  functionalList: readonly FunctionalEntry[],
  enabledFeatureMap: EnabledFeatureMap,
): FunctionalEntry[] {
  return functionalList.flatMap((entry) => {
    const toolList = entry.toolList.flatMap((tool) => {
      const selected = selectTool(tool, enabledFeatureMap);

      return selected === null ? [] : [selected];
    });

    if (entry.pageActionList === undefined) return toolList.length === 0 ? [] : [{ ...entry, toolList }];

    const pageActionList = entry.pageActionList.filter((feature) => isFeatureEnabled(feature, enabledFeatureMap));

    return toolList.length === 0 && pageActionList.length === 0 ? [] : [{ ...entry, toolList, pageActionList }];
  });
}
