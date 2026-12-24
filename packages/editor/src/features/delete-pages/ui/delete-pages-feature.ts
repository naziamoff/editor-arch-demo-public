import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { DeletePagesAction } from "./DeletePagesAction";

export const deletePagesFeature = {
  id: "delete-pages",
  PageAction: DeletePagesAction,
} satisfies FeatureDefinition;
