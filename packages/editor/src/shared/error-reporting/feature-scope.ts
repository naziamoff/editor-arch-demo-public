import { createContext } from "react";

/** Which feature slot a component renders in, for the facts of a failure nothing below it reported. */
export interface FeatureScope {
  featureId: string;
  slot: string;
}

export const FeatureScopeContext = createContext<FeatureScope | null>(null);
