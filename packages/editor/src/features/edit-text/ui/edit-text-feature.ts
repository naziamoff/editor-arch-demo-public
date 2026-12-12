import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { EditTextLayer } from "./EditTextLayer";
import { EDIT_TEXT_FEATURE_ID } from "./use-edit-text-store";

export const editTextFeature: FeatureDefinition = {
  id: EDIT_TEXT_FEATURE_ID,
  PageLayer: EditTextLayer,
};
