import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { ZoomControls } from "./ZoomControls";

export const zoomFeature: FeatureDefinition = {
  id: "zoom",
  toolbarGroup: "view",
  ToolbarItem: ZoomControls,
};
