import { useStore } from "zustand";
import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import type { ShapeSettings } from "../config/shape-config";
import { createShapeSettingsStore, type ShapeSettingsStore } from "../model/shape-settings-store";
import { SHAPES_TOOL_ID } from "./shapes-tool-id";

export function useShapeSettingsStore(): ShapeSettingsStore {
  return useFeatureStore(SHAPES_TOOL_ID, createShapeSettingsStore);
}

export function useShapeSettings(): ShapeSettings {
  return useStore(useShapeSettingsStore(), (state) => state.settings);
}
