import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { ShapeObjectBarItem } from "./ShapeObjectBarItem";
import { ShapesLayer } from "./ShapesLayer";
import { ShapesOptions } from "./ShapesOptions";
import { SHAPES_TOOL_ID } from "./shapes-tool-id";

export const shapesFeature = {
  id: SHAPES_TOOL_ID,
  tool: { ToolOptions: ShapesOptions },
  PageLayer: ShapesLayer,
  ObjectBarItem: ShapeObjectBarItem,
} satisfies FeatureDefinition;
