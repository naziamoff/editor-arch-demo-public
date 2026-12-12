import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import { createEditTextStore, type EditTextStore } from "../model/edit-text-store";

export const EDIT_TEXT_FEATURE_ID = "edit-text";

export function useEditTextStore(): EditTextStore {
  return useFeatureStore(EDIT_TEXT_FEATURE_ID, createEditTextStore);
}
