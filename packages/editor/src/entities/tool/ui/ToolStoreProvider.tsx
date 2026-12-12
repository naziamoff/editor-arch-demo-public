import { createContext, useContext, type ReactNode } from "react";
import type { ToolStore } from "../model/tool-store";

const ToolStoreContext = createContext<ToolStore | null>(null);

interface ToolStoreProviderProps {
  store: ToolStore;
  children: ReactNode;
}

export function ToolStoreProvider({ store, children }: ToolStoreProviderProps) {
  return <ToolStoreContext.Provider value={store}>{children}</ToolStoreContext.Provider>;
}

export function useToolStore(): ToolStore {
  const store = useContext(ToolStoreContext);

  if (store === null) {
    throw new Error("ToolStoreProvider is missing");
  }

  return store;
}
