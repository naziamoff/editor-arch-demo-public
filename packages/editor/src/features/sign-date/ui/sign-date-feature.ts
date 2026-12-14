import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { SignDateLayer } from "./SignDateLayer";
import { SignDateOptions } from "./SignDateOptions";
import { SIGN_DATE_TOOL_ID } from "./sign-date-tool-id";

export const signDateFeature = {
  id: SIGN_DATE_TOOL_ID,
  tool: { ToolOptions: SignDateOptions },
  PageLayer: SignDateLayer,
} satisfies FeatureDefinition;
