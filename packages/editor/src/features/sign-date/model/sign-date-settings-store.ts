import { createStore } from "zustand/vanilla";
import { DEFAULT_SIGN_DATE_SETTINGS, type SignDateSettings } from "../config/date-format";

export interface SignDateSettingsState {
  settings: SignDateSettings;
  change(patch: Partial<SignDateSettings>): void;
}

/** The format and size of the next date; only the date tool reads it, so it lives in the feature. */
export function createSignDateSettingsStore() {
  return createStore<SignDateSettingsState>()((set) => ({
    settings: DEFAULT_SIGN_DATE_SETTINGS,
    change: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
  }));
}

export type SignDateSettingsStore = ReturnType<typeof createSignDateSettingsStore>;
