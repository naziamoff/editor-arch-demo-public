import { useStore } from "zustand";
import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import { createFillStore, type FillState, type FillStore } from "../model/fill-store";
import { FILL_FIELDS_TOOL_ID } from "./fill-fields-tool-id";

export function useFillStore(): FillStore {
  return useFeatureStore(FILL_FIELDS_TOOL_ID, createFillStore);
}

export function useFillState<T>(select: (state: FillState) => T): T {
  return useStore(useFillStore(), select);
}
