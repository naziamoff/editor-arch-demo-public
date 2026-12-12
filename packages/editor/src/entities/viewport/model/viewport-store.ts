import { createStore } from "zustand/vanilla";

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 2;
export const SCALE_STEP = 0.25;
export const DEFAULT_SCALE = 1;

export function clampScale(scale: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

export interface ViewportState {
  scale: number;
  /** The page that takes up most of the view; null until the page view has measured. */
  currentPageId: string | null;
  setCurrentPageId(pageId: string): void;
  zoomIn(): void;
  zoomOut(): void;
  resetZoom(): void;
}

export function createViewportStore() {
  return createStore<ViewportState>()((set) => ({
    scale: DEFAULT_SCALE,
    currentPageId: null,
    setCurrentPageId: (pageId) => set({ currentPageId: pageId }),
    zoomIn: () => set((state) => ({ scale: clampScale(state.scale + SCALE_STEP) })),
    zoomOut: () => set((state) => ({ scale: clampScale(state.scale - SCALE_STEP) })),
    resetZoom: () => set({ scale: DEFAULT_SCALE }),
  }));
}

export type ViewportStore = ReturnType<typeof createViewportStore>;
