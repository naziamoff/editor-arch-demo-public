import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { ShapeObjectBarItem } from "./ShapeObjectBarItem";
import { ShapesIcon } from "./ShapesIcon";
import { ShapesLayer } from "./ShapesLayer";
import { ShapesOptions } from "./ShapesOptions";
import { SHAPES_TOOL_ID } from "./shapes-tool-id";

export const shapesFeature: FeatureDefinition = {
  id: SHAPES_TOOL_ID,
  toolbarGroup: "tools",
  tool: {
    labelKey: "shapes.toolLabel",
    descriptionKey: "shapes.toolDescription",
    Icon: ShapesIcon,
    color: "#FC4600",
    shortcutKey: "S",
    ToolOptions: ShapesOptions,
  },
  PageLayer: ShapesLayer,
  ObjectBarItem: ShapeObjectBarItem,
};
