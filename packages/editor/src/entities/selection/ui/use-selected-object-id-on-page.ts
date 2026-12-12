import { useStore } from "zustand";
import { useSelectionStore } from "./SelectionStoreProvider";

/** The selected object's id if it is on this page: a page re-renders only when its own selection changes. */
export function useSelectedObjectIdOnPage(pageId: string): string | null {
  return useStore(useSelectionStore(), (state) =>
    state.selectedObject?.pageId === pageId ? state.selectedObject.objectId : null,
  );
}
