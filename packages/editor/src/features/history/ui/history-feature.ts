import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { HistoryButtons } from "./HistoryButtons";

export const historyFeature: FeatureDefinition = {
  id: "history",
  toolbarGroup: "history",
  ToolbarItem: HistoryButtons,
};
