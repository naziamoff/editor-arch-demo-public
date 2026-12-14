import { useStore } from "zustand";
import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import { createSavedSignatureStore, type SavedSignatureState, type SavedSignatureStore } from "../model/saved-signature-store";
import { SIGN_SIGNATURE_TOOL_ID } from "./sign-signature-tool-id";

export function useSavedSignatureStore(): SavedSignatureStore {
  return useFeatureStore(SIGN_SIGNATURE_TOOL_ID, createSavedSignatureStore);
}

export function useSavedSignature<T>(select: (state: SavedSignatureState) => T): T {
  return useStore(useSavedSignatureStore(), select);
}
