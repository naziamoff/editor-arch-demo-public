import { createContext, useContext, type ReactNode } from "react";
import type { FunctionalStore } from "../model/functional-store";

const FunctionalStoreContext = createContext<FunctionalStore | null>(null);

interface FunctionalStoreProviderProps {
  store: FunctionalStore;
  children: ReactNode;
}

export function FunctionalStoreProvider({ store, children }: FunctionalStoreProviderProps) {
  return <FunctionalStoreContext.Provider value={store}>{children}</FunctionalStoreContext.Provider>;
}

export function useFunctionalStore(): FunctionalStore {
  const store = useContext(FunctionalStoreContext);

  if (store === null) {
    throw new Error("FunctionalStoreProvider is missing");
  }

  return store;
}
