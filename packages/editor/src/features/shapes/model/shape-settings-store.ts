import { createStore } from "zustand/vanilla";
import { DEFAULT_SHAPE_SETTINGS, type ShapeSettings } from "../config/shape-config";

export interface ShapeSettingsState {
  settings: ShapeSettings;
  change(patch: Partial<ShapeSettings>): void;
}

/** What the next shape starts with; only the shapes tool reads it, so it lives in the feature. */
export function createShapeSettingsStore() {
  return createStore<ShapeSettingsState>()((set) => ({
    settings: DEFAULT_SHAPE_SETTINGS,
    change: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
  }));
}

export type ShapeSettingsStore = ReturnType<typeof createShapeSettingsStore>;
