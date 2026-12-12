import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { HighlightAreaLayer } from "./HighlightAreaLayer";
import { HighlightAreaOptions } from "./HighlightAreaOptions";
import { HIGHLIGHT_AREA_TOOL_ID } from "./highlight-area-tool-id";

export const highlightAreaFeature: FeatureDefinition = {
  id: HIGHLIGHT_AREA_TOOL_ID,
  toolbarGroup: "tools",
  toolGroup: "highlight",
  toolMode: { labelKey: "highlight.areaMode", ToolOptions: HighlightAreaOptions },
  PageLayer: HighlightAreaLayer,
};
