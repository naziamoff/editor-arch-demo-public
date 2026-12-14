import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { ADD_TEXT_TOOL_ID } from "./add-text-tool-id";
import { AddTextLayer } from "./AddTextLayer";

export const addTextFeature = {
  id: ADD_TEXT_TOOL_ID,
  // No settings: the tool only places a caret where the page is clicked.
  tool: {},
  PageLayer: AddTextLayer,
} satisfies FeatureDefinition;
