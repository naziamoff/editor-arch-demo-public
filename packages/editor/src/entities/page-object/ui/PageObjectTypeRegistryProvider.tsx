import { createContext, useCallback, useContext, type ReactNode } from "react";
import type { PageObject } from "@editor/document/model/primitive";
import type { PageObjectTypeEntry, PageObjectTypeRegistry } from "./page-object-type";

const PageObjectTypeRegistryContext = createContext<PageObjectTypeRegistry | null>(null);

interface PageObjectTypeRegistryProviderProps {
  /** Built by the app from the looks the slices that draw each type give. */
  registry: PageObjectTypeRegistry;
  children: ReactNode;
}

export function PageObjectTypeRegistryProvider({ registry, children }: PageObjectTypeRegistryProviderProps) {
  return <PageObjectTypeRegistryContext.Provider value={registry}>{children}</PageObjectTypeRegistryContext.Provider>;
}

/** How the editor shows an object, by its type: `usePageObjectTypeOf()(pageObject).rotatable`. */
export function usePageObjectTypeOf(): (pageObject: PageObject) => PageObjectTypeEntry<PageObject> {
  const registry = useContext(PageObjectTypeRegistryContext);

  if (registry === null) {
    throw new Error("PageObjectTypeRegistryProvider is missing");
  }

  return useCallback((pageObject: PageObject) => registry[pageObject.type] as PageObjectTypeEntry<PageObject>, [registry]);
}
