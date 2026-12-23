import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { FillBar } from "./FillBar";
import { FillLayer } from "./FillLayer";
import { FILL_FIELDS_TOOL_ID } from "./fill-fields-tool-id";

export const fillFieldsFeature = {
  id: FILL_FIELDS_TOOL_ID,
  tool: { ToolOptions: FillBar },
  PageLayer: FillLayer,
} satisfies FeatureDefinition;
