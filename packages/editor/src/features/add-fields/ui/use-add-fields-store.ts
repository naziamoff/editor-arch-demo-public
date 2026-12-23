import { useStore } from "zustand";
import type { FormFieldKind } from "@editor/document/model/primitive";
import { useFeatureStore } from "@/shared/feature-store/FeatureStoreRegistryProvider";
import { createAddFieldsStore, type AddFieldsStore } from "../model/add-fields-store";
import { ADD_FIELDS_TOOL_ID } from "./add-fields-tool-id";

export function useAddFieldsStore(): AddFieldsStore {
  return useFeatureStore(ADD_FIELDS_TOOL_ID, createAddFieldsStore);
}

export function useArmedKind(): FormFieldKind | null {
  return useStore(useAddFieldsStore(), (state) => state.armedKind);
}
