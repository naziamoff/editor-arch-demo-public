import { useStore } from "zustand";
import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import { createSavedInitialsStore, type SavedInitialsState, type SavedInitialsStore } from "../model/saved-initials-store";
import { SIGN_INITIALS_TOOL_ID } from "./sign-initials-tool-id";

export function useSavedInitialsStore(): SavedInitialsStore {
  return useFeatureStore(SIGN_INITIALS_TOOL_ID, createSavedInitialsStore);
}

export function useSavedInitials<T>(select: (state: SavedInitialsState) => T): T {
  return useStore(useSavedInitialsStore(), select);
}
