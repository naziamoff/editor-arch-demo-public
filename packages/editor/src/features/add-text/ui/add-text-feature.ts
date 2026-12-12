import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { AddTextLayer } from "./AddTextLayer";
import { ADD_TEXT_TOOL_ID, AddTextToolButton } from "./AddTextToolButton";

export const addTextFeature: FeatureDefinition = {
  id: ADD_TEXT_TOOL_ID,
  toolbarGroup: "tools",
  ToolbarItem: AddTextToolButton,
  PageLayer: AddTextLayer,
};
