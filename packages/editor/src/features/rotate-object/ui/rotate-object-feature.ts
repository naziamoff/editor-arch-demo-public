import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { useObjectRotate } from "./use-object-rotate";

export const ROTATE_OBJECT_FEATURE_ID = "rotate-object";

/** A turn handle above the selected mark's frame; text and highlights are not turned. */
export const rotateObjectFeature = {
  id: ROTATE_OBJECT_FEATURE_ID,
  useObjectInteraction: useObjectRotate,
} satisfies FeatureDefinition;
