import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { useObjectResize } from "./use-object-resize";

export const RESIZE_OBJECT_FEATURE_ID = "resize-object";

/** Handles on the selected mark's frame; text is left to its font size. */
export const resizeObjectFeature = {
  id: RESIZE_OBJECT_FEATURE_ID,
  useObjectInteraction: useObjectResize,
} satisfies FeatureDefinition;
