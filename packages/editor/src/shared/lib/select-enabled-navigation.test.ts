import { expect, it } from "vitest";
import { EDIT_FUNCTIONAL, SIGN_FUNCTIONAL } from "../config/functional";
import type { FunctionalEntry } from "../config/navigation";
import { ADD_TEXT_LOOK, HIGHLIGHT_LOOK, SIGN_DATE_LOOK } from "../config/tool-look";
import { selectEnabledNavigation } from "./select-enabled-navigation";
import { featureIdListOf } from "./testing/feature-id-list-of";

const navigation: FunctionalEntry[] = [
  {
    functional: EDIT_FUNCTIONAL,
    toolList: [
      { kind: "tool", feature: { id: "add-text", tool: {} }, look: ADD_TEXT_LOOK },
      {
        kind: "tool-group",
        id: "highlight",
        look: HIGHLIGHT_LOOK,
        modeList: [
          { feature: { id: "highlight-text", tool: {} }, labelKey: "highlight.textMode" },
          { feature: { id: "highlight-area", tool: {} }, labelKey: "highlight.areaMode" },
        ],
      },
    ],
  },
  { functional: SIGN_FUNCTIONAL, toolList: [{ kind: "tool", feature: { id: "sign-date", tool: {} }, look: SIGN_DATE_LOOK }] },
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
