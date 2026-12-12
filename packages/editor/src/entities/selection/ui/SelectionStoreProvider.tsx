import { createContext, useContext, type ReactNode } from "react";
import type { SelectionStore } from "../model/selection-store";

const SelectionStoreContext = createContext<SelectionStore | null>(null);

interface SelectionStoreProviderProps {
  store: SelectionStore;
  children: ReactNode;
}

export function SelectionStoreProvider({ store, children }: SelectionStoreProviderProps) {
  return <SelectionStoreContext.Provider value={store}>{children}</SelectionStoreContext.Provider>;
}

export function useSelectionStore(): SelectionStore {
  const store = useContext(SelectionStoreContext);

  if (store === null) {
    throw new Error("SelectionStoreProvider is missing");
  }

  return store;
}
