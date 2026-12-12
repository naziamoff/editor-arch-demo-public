import { createStore } from "zustand/vanilla";
import { DEFAULT_DRAW_SETTINGS, type DrawSettings } from "../config/draw-config";

export interface DrawSettingsState {
  settings: DrawSettings;
  change(patch: Partial<DrawSettings>): void;
}

/** What the next stroke is drawn with; only the draw tool reads it, so it lives in the feature. */
export function createDrawSettingsStore() {
  return createStore<DrawSettingsState>()((set) => ({
    settings: DEFAULT_DRAW_SETTINGS,
    change: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
  }));
}

export type DrawSettingsStore = ReturnType<typeof createDrawSettingsStore>;
