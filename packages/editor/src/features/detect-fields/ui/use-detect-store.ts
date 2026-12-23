import { useStore } from "zustand";
import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import { createDetectStore, type DetectState, type DetectStore } from "../model/detect-store";
import { DETECT_FIELDS_TOOL_ID } from "./detect-fields-tool-id";

export function useDetectStore(): DetectStore {
  return useFeatureStore(DETECT_FIELDS_TOOL_ID, createDetectStore);
}

export function useDetectState<T>(select: (state: DetectState) => T): T {
  return useStore(useDetectStore(), select);
}
