import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { useMovePages } from "./use-move-pages";

export const movePagesFeature = {
  id: "move-pages",
  usePageMove: useMovePages,
} satisfies FeatureDefinition;
