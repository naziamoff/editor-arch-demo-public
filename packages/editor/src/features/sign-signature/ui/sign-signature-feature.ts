import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { SignSignatureLayer } from "./SignSignatureLayer";
import { SignSignatureOptions } from "./SignSignatureOptions";
import { SIGN_SIGNATURE_TOOL_ID } from "./sign-signature-tool-id";

export const signSignatureFeature = {
  id: SIGN_SIGNATURE_TOOL_ID,
  tool: { ToolOptions: SignSignatureOptions },
  PageLayer: SignSignatureLayer,
} satisfies FeatureDefinition;
