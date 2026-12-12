import { createStore } from "zustand/vanilla";

export interface SelectedObject {
  pageId: string;
  objectId: string;
}

export interface SelectionState {
  selectedObject: SelectedObject | null;
  activatedObject: SelectedObject | null;
  selectObject(selectedObject: SelectedObject): void;
  clearSelection(): void;
  activateObject(target: SelectedObject): void;
}

export function createSelectionStore() {
  return createStore<SelectionState>()((set) => ({
    selectedObject: null,
    activatedObject: null,
    selectObject: (selectedObject) => set({ selectedObject }),
    clearSelection: () => set({ selectedObject: null }),
    activateObject: ({ pageId, objectId }) => set({ activatedObject: { pageId, objectId } }),
  }));
}

export type SelectionStore = ReturnType<typeof createSelectionStore>;
