import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { ZoomControls } from "./ZoomControls";

export const zoomFeature = {
  id: "zoom",
  ToolbarItem: ZoomControls,
} satisfies FeatureDefinition;
