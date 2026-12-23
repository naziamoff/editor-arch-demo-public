import { createStore } from "zustand/vanilla";

export interface DetectState {
  /** The places the reader turned off: they stay places, not fields. */
  excludedKeySet: ReadonlySet<string>;
  /** The place last brought into view from the list. */
  shownKey: string | null;
  /** How many fields the last Add made, for the note that follows it; null before. */
  addedCount: number | null;
  toggle(key: string): void;
  setExcluded(keyList: readonly string[]): void;
  show(key: string | null): void;
  setAddedCount(count: number | null): void;
}

export function createDetectStore() {
  return createStore<DetectState>()((set) => ({
    excludedKeySet: new Set(),
    shownKey: null,
    addedCount: null,
    toggle: (key) =>
      set(({ excludedKeySet }) => {
        const next = new Set(excludedKeySet);

        if (!next.delete(key)) next.add(key);

        return { excludedKeySet: next };
      }),
    setExcluded: (keyList) => set({ excludedKeySet: new Set(keyList) }),
    show: (shownKey) => set({ shownKey }),
    setAddedCount: (addedCount) => set({ addedCount }),
  }));
}

export type DetectStore = ReturnType<typeof createDetectStore>;
