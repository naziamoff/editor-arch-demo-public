import { useStore } from "zustand";
import type { SelectedObject } from "../model/selection-store";
import { useSelectionStore } from "./SelectionStoreProvider";

export function useActivatedObject(): SelectedObject | null {
  return useStore(useSelectionStore(), (state) => state.activatedObject);
}
