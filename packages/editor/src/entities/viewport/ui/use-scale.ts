import { useStore } from "zustand";
import { useViewportStore } from "./ViewportStoreProvider";

export function useScale(): number {
  return useStore(useViewportStore(), (state) => state.scale);
}
