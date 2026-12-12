import { useStore } from "zustand";
import { useSelectionStore } from "./SelectionStoreProvider";

export function useIsObjectSelected(objectId: string): boolean {
  return useStore(useSelectionStore(), (state) => state.selectedObject?.objectId === objectId);
}
