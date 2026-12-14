import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { HistoryButtons } from "./HistoryButtons";

export const historyFeature = {
  id: "history",
  ToolbarItem: HistoryButtons,
} satisfies FeatureDefinition;
