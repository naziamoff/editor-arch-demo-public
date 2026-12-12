import { useViewportStore } from "./ViewportStoreProvider";

export function useViewportActions() {
  const { zoomIn, zoomOut, resetZoom, setCurrentPageId } = useViewportStore().getState();

  return { zoomIn, zoomOut, resetZoom, setCurrentPageId };
}
