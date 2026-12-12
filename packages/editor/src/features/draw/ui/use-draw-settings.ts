import { useStore } from "zustand";
import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import type { DrawSettings } from "../config/draw-config";
import { createDrawSettingsStore, type DrawSettingsStore } from "../model/draw-settings-store";
import { DRAW_TOOL_ID } from "./draw-tool-id";

export function useDrawSettingsStore(): DrawSettingsStore {
  return useFeatureStore(DRAW_TOOL_ID, createDrawSettingsStore);
}

export function useDrawSettings(): DrawSettings {
  return useStore(useDrawSettingsStore(), (state) => state.settings);
}
