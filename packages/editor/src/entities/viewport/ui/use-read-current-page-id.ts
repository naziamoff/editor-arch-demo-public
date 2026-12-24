import { useCallback } from "react";
import { useViewportStore } from "./ViewportStoreProvider";

/** Reads the current page when called, without re-rendering when it changes. */
export function useReadCurrentPageId(): () => string | null {
  const store = useViewportStore();

  return useCallback(() => store.getState().currentPageId, [store]);
}
