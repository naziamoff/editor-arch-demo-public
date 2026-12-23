import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { DetectFieldsLayer } from "./DetectFieldsLayer";
import { DetectFieldsPanel } from "./DetectFieldsPanel";
import { DETECT_FIELDS_TOOL_ID } from "./detect-fields-tool-id";

export const detectFieldsFeature = {
  id: DETECT_FIELDS_TOOL_ID,
  tool: { ToolPanel: DetectFieldsPanel },
  PageLayer: DetectFieldsLayer,
} satisfies FeatureDefinition;
