import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { SignInitialsLayer } from "./SignInitialsLayer";
import { SignInitialsOptions } from "./SignInitialsOptions";
import { SIGN_INITIALS_TOOL_ID } from "./sign-initials-tool-id";

export const signInitialsFeature = {
  id: SIGN_INITIALS_TOOL_ID,
  tool: { ToolOptions: SignInitialsOptions },
  PageLayer: SignInitialsLayer,
} satisfies FeatureDefinition;
