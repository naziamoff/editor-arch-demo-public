import { useStore } from "zustand";
import { useViewportStore } from "./ViewportStoreProvider";

export function useCurrentPageId(): string | null {
  return useStore(useViewportStore(), (state) => state.currentPageId);
}
