import { expect, it } from "vitest";
import type { FeatureDefinition, ToolbarItemEntry } from "../config/feature-definition";
import { toToolbarGroupList } from "./to-toolbar-group-list";

function ToolbarItem() {
  return null;
}

function toItemId(item: ToolbarItemEntry) {
  if (item.kind === "tool-group") return `${item.id}[${item.modeList.map((mode) => mode.id).join(",")}]`;

  return item.kind === "tool" ? `tool:${item.id}` : item.id;
}

function toIdList(featureList: FeatureDefinition[]) {
  return toToolbarGroupList(featureList).map(({ id, itemList }) => [id, itemList.map(toItemId)]);
}

it("puts neighbouring features of one group together", () => {
  expect(
    toIdList([
      { id: "history", toolbarGroup: "history", ToolbarItem },
      { id: "add-text", toolbarGroup: "tools", ToolbarItem },
      { id: "zoom", toolbarGroup: "tools", ToolbarItem },
    ]),
  ).toEqual([
    ["history", ["history"]],
    ["tools", ["add-text", "zoom"]],
  ]);
});

it("skips a feature that has nothing to show in the toolbar", () => {
  expect(toIdList([{ id: "shortcut-only", toolbarGroup: "tools" }, { id: "page-layer-only" }])).toEqual([]);
});

it("folds the modes of one tool group into a single toolbar item, in feature order", () => {
  expect(
    toIdList([
      { id: "highlight-text", toolbarGroup: "tools", toolGroup: "highlight", toolMode: { labelKey: "highlight.textMode" } },
      { id: "add-text", toolbarGroup: "tools", ToolbarItem },
      { id: "highlight-area", toolbarGroup: "tools", toolGroup: "highlight", toolMode: { labelKey: "highlight.areaMode" } },
    ]),
  ).toEqual([["tools", ["highlight[highlight-text,highlight-area]", "add-text"]]]);
});

it("drops the tool group when none of its modes is enabled", () => {
  expect(toIdList([{ id: "add-text", toolbarGroup: "tools", ToolbarItem }])).toEqual([["tools", ["add-text"]]]);
});

it("gives a tool feature its own tool item, which draws its button from the definition", () => {
  const tool = { labelKey: "toolbar.select", descriptionKey: "toolbar.selectDescription", Icon: ToolbarItem, color: "#000" } as const;

  expect(
    toIdList([
      { id: "add-text", toolbarGroup: "tools", ToolbarItem },
      { id: "shapes", toolbarGroup: "tools", tool },
    ]),
  ).toEqual([["tools", ["add-text", "tool:shapes"]]]);
});
