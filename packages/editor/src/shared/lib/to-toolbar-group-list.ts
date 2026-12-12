import type { FeatureDefinition, ToolbarGroupEntry, ToolbarItemEntry } from "../config/feature-definition";

function toItem(feature: FeatureDefinition): ToolbarItemEntry | null {
  const { id, toolGroup, toolMode, tool, ToolbarItem } = feature;

  if (toolGroup !== undefined && toolMode !== undefined) {
    return { kind: "tool-group", id: toolGroup, modeList: [{ id, ...toolMode }] };
  }

  if (tool !== undefined) {
    return { kind: "tool", id, tool };
  }

  return ToolbarItem === undefined ? null : { kind: "feature", id, ToolbarItem };
}

export function toToolbarGroupList(featureList: readonly FeatureDefinition[]): ToolbarGroupEntry[] {
  const groupList: ToolbarGroupEntry[] = [];

  for (const feature of featureList) {
    const item = feature.toolbarGroup === undefined ? null : toItem(feature);

    if (feature.toolbarGroup === undefined || item === null) {
      continue;
    }

    let group = groupList.at(-1);

    if (group?.id !== feature.toolbarGroup) {
      group = { id: feature.toolbarGroup, itemList: [] };
      groupList.push(group);
    }

    // A mode joins its tool group wherever the group already stands in this toolbar group.
    const toolGroupItem = item.kind === "tool-group"
      ? group.itemList.find((candidate) => candidate.kind === "tool-group" && candidate.id === item.id)
      : undefined;

    if (toolGroupItem?.kind === "tool-group" && item.kind === "tool-group") {
      toolGroupItem.modeList.push(...item.modeList);
    } else {
      group.itemList.push(item);
    }
  }

  return groupList;
}
