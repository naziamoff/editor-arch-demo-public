import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { PasswordBar } from "./PasswordBar";
import { PASSWORD_TOOL_ID } from "./password-tool-id";

export const passwordFeature = {
  id: PASSWORD_TOOL_ID,
  tool: { ToolOptions: PasswordBar },
} satisfies FeatureDefinition;
