import { PencilSimpleIcon } from "@phosphor-icons/react";
import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { DrawLayer } from "./DrawLayer";
import { DrawOptions } from "./DrawOptions";
import { DRAW_TOOL_ID } from "./draw-tool-id";
import { InkObjectBarItem } from "./InkObjectBarItem";

export const drawFeature: FeatureDefinition = {
  id: DRAW_TOOL_ID,
  toolbarGroup: "tools",
  tool: {
    labelKey: "draw.toolLabel",
    descriptionKey: "draw.toolDescription",
    Icon: PencilSimpleIcon,
    color: "#00A143",
    shortcutKey: "D",
    ToolOptions: DrawOptions,
  },
  PageLayer: DrawLayer,
  ObjectBarItem: InkObjectBarItem,
};
