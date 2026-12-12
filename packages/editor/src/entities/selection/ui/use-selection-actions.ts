import { useSelectionStore } from "./SelectionStoreProvider";

export function useSelectionActions() {
  const { selectObject, clearSelection, activateObject } = useSelectionStore().getState();

  return { selectObject, clearSelection, activateObject };
}
