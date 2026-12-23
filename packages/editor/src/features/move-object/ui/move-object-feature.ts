import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { NudgeObjectKeys } from "./NudgeObjectKeys";
import { useObjectDrag } from "./use-object-drag";

export const MOVE_OBJECT_FEATURE_ID = "move-object";

export const moveObjectFeature = {
  id: MOVE_OBJECT_FEATURE_ID,
  useObjectInteraction: useObjectDrag,
  ObjectBarItem: NudgeObjectKeys,
} satisfies FeatureDefinition;
