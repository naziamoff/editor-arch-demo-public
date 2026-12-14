import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { DrawLayer } from "./DrawLayer";
import { DrawOptions } from "./DrawOptions";
import { DRAW_TOOL_ID } from "./draw-tool-id";
import { InkObjectBarItem } from "./InkObjectBarItem";

export const drawFeature = {
  id: DRAW_TOOL_ID,
  tool: { ToolOptions: DrawOptions },
  PageLayer: DrawLayer,
  ObjectBarItem: InkObjectBarItem,
} satisfies FeatureDefinition;
