import { createContext, useContext, type ReactNode } from "react";
import type { ToolPresetStore } from "../model/tool-preset-store";

const ToolPresetStoreContext = createContext<ToolPresetStore | null>(null);

interface ToolPresetStoreProviderProps {
  store: ToolPresetStore;
  children: ReactNode;
}

export function ToolPresetStoreProvider({ store, children }: ToolPresetStoreProviderProps) {
  return <ToolPresetStoreContext.Provider value={store}>{children}</ToolPresetStoreContext.Provider>;
}

export function useToolPresetStore(): ToolPresetStore {
  const store = useContext(ToolPresetStoreContext);

  if (store === null) {
    throw new Error("ToolPresetStoreProvider is missing");
  }

  return store;
}
