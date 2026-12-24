import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { RotatePagesAction } from "./RotatePagesAction";

export const rotatePagesFeature = {
  id: "rotate-pages",
  PageAction: RotatePagesAction,
} satisfies FeatureDefinition;
