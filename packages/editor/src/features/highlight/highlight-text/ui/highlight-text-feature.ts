import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { HighlightTextLayer } from "./HighlightTextLayer";
import { HighlightTextOptions } from "./HighlightTextOptions";
import { HIGHLIGHT_TEXT_TOOL_ID } from "./highlight-text-tool-id";

export const highlightTextFeature = {
  id: HIGHLIGHT_TEXT_TOOL_ID,
  tool: { ToolOptions: HighlightTextOptions },
  PageLayer: HighlightTextLayer,
} satisfies FeatureDefinition;
