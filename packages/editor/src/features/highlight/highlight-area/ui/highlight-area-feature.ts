import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { HighlightAreaLayer } from "./HighlightAreaLayer";
import { HighlightAreaOptions } from "./HighlightAreaOptions";
import { HIGHLIGHT_AREA_TOOL_ID } from "./highlight-area-tool-id";

export const highlightAreaFeature = {
  id: HIGHLIGHT_AREA_TOOL_ID,
  tool: { ToolOptions: HighlightAreaOptions },
  PageLayer: HighlightAreaLayer,
} satisfies FeatureDefinition;
