import { createContext, useContext, type ReactNode } from "react";
import type { ViewportStore } from "../model/viewport-store";

const ViewportStoreContext = createContext<ViewportStore | null>(null);

interface ViewportStoreProviderProps {
  store: ViewportStore;
  children: ReactNode;
}

export function ViewportStoreProvider({ store, children }: ViewportStoreProviderProps) {
  return <ViewportStoreContext.Provider value={store}>{children}</ViewportStoreContext.Provider>;
}

export function useViewportStore(): ViewportStore {
  const store = useContext(ViewportStoreContext);

  if (store === null) {
    throw new Error("ViewportStoreProvider is missing");
  }

  return store;
}
