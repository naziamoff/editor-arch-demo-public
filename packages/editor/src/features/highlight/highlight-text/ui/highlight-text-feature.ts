import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { HighlightTextLayer } from "./HighlightTextLayer";
import { HighlightTextOptions } from "./HighlightTextOptions";
import { HIGHLIGHT_TEXT_TOOL_ID } from "./highlight-text-tool-id";

export const highlightTextFeature: FeatureDefinition = {
  id: HIGHLIGHT_TEXT_TOOL_ID,
  toolbarGroup: "tools",
  toolGroup: "highlight",
  toolMode: { labelKey: "highlight.textMode", ToolOptions: HighlightTextOptions },
  PageLayer: HighlightTextLayer,
};
