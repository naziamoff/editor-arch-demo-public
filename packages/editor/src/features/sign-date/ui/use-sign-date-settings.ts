import { useStore } from "zustand";
import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import type { SignDateSettings } from "../config/date-format";
import { createSignDateSettingsStore, type SignDateSettingsStore } from "../model/sign-date-settings-store";
import { SIGN_DATE_TOOL_ID } from "./sign-date-tool-id";

export function useSignDateSettingsStore(): SignDateSettingsStore {
  return useFeatureStore(SIGN_DATE_TOOL_ID, createSignDateSettingsStore);
}

export function useSignDateSettings(): SignDateSettings {
  return useStore(useSignDateSettingsStore(), (state) => state.settings);
}
