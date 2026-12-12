import { createContext, useContext, useState, type ReactNode } from "react";

type FeatureStoreRegistry = Map<string, unknown>;

const FeatureStoreRegistryContext = createContext<FeatureStoreRegistry | null>(null);

interface FeatureStoreRegistryProviderProps {
  children: ReactNode;
}

export function FeatureStoreRegistryProvider({ children }: FeatureStoreRegistryProviderProps) {
  const [registry] = useState<FeatureStoreRegistry>(() => new Map());

  return <FeatureStoreRegistryContext.Provider value={registry}>{children}</FeatureStoreRegistryContext.Provider>;
}

export function useFeatureStore<TStore>(featureId: string, createStore: () => TStore): TStore {
  const registry = useContext(FeatureStoreRegistryContext);

  if (registry === null) {
    throw new Error("FeatureStoreRegistryProvider is missing");
  }

  if (!registry.has(featureId)) {
    registry.set(featureId, createStore());
  }

  return registry.get(featureId) as TStore;
}
