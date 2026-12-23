import { PlusSquareIcon } from "@phosphor-icons/react";
import { describe, expect, it } from "vitest";
import { EDIT_FUNCTIONAL } from "@/shared/config/functional";
import type { FunctionalEntry } from "@/shared/config/navigation";
import type { ToolLook } from "@/shared/config/tool-look";
import { findPanelTool } from "./find-panel-tool";

const Panel = () => null;
const look: ToolLook = { labelKey: "addFields.toolLabel", descriptionKey: "addFields.toolDescription", Icon: PlusSquareIcon, tint: 2 };
const navigation: FunctionalEntry[] = [
  {
    functional: EDIT_FUNCTIONAL,
    toolList: [
      { kind: "tool", feature: { id: "plain", tool: {} }, look },
      { kind: "tool", feature: { id: "with-panel", tool: { ToolPanel: Panel } }, look },
    ],
  },
];

describe("findPanelTool", () => {
  it("finds the active tool's panel and the look the navigation gives it", () => {
    expect(findPanelTool(navigation, "with-panel")).toEqual({ featureId: "with-panel", look, ToolPanel: Panel });
  });

  it("is nothing with no tool active, or a tool without a panel", () => {
    expect(findPanelTool(navigation, null)).toBeNull();
    expect(findPanelTool(navigation, "plain")).toBeNull();
  });
});
