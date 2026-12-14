import { expect, it } from "vitest";
import type { FunctionalDefinition } from "../config/functional";
import type { FunctionalEntry } from "../config/navigation";
import type { ToolGroupLook, ToolLook } from "../config/tool-look";
import { selectEnabledNavigation } from "./select-enabled-navigation";
import { featureIdListOf } from "./testing/feature-id-list-of";

const Icon = () => null;
const look: ToolLook = { labelKey: "toolbar.select", descriptionKey: "toolbar.selectDescription", Icon, color: "#000" };
const groupLook: ToolGroupLook = { ...look, modeLabelKey: "toolbar.tools" };
const blockOf = (id: string): FunctionalDefinition => ({ id, labelKey: "toolbar.tools", descriptionKey: "toolbar.view", Icon, color: "#000", ink: "#000" });
const EDIT_FUNCTIONAL = blockOf("edit");
const SIGN_FUNCTIONAL = blockOf("sign");

const navigation: FunctionalEntry[] = [
  {
    functional: EDIT_FUNCTIONAL,
    toolList: [
      { kind: "tool", feature: { id: "add-text", tool: {} }, look },
      {
        kind: "tool-group",
        id: "highlight",
        look: groupLook,
        modeList: [
          { feature: { id: "highlight-text", tool: {} }, labelKey: "toolbar.changes" },
          { feature: { id: "highlight-area", tool: {} }, labelKey: "toolbar.view" },
        ],
      },
    ],
  },
  { functional: SIGN_FUNCTIONAL, toolList: [{ kind: "tool", feature: { id: "sign-date", tool: {} }, look }] },
];

function shapeOf(functionalList: FunctionalEntry[]) {
  return functionalList.map((entry) => [entry.functional.id, featureIdListOf([entry])]);
}

it("keeps the surface's order when the host turned nothing off", () => {
  expect(shapeOf(selectEnabledNavigation(navigation, {}))).toEqual([
    ["edit", ["add-text", "highlight-text", "highlight-area"]],
    ["sign", ["sign-date"]],
  ]);
});

it("drops a tool whose feature is off, and a group mode the same way", () => {
  expect(shapeOf(selectEnabledNavigation(navigation, { "add-text": false, "highlight-area": false }))).toEqual([
    ["edit", ["highlight-text"]],
    ["sign", ["sign-date"]],
  ]);
});

it("drops a tool group with no mode left, and a block with no tool left", () => {
  expect(
    shapeOf(selectEnabledNavigation(navigation, { "highlight-text": false, "highlight-area": false, "sign-date": false })),
  ).toEqual([["edit", ["add-text"]]]);
});
