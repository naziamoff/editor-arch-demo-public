import { useEffect } from "react";
import { useFunctionalStore } from "@/entities/functional/ui/FunctionalStoreProvider";
import type { FunctionalEntry } from "@/shared/config/navigation";

/**
 * When the active block is not in the surface's navigation (the host turned all its features off, or the surface
 * has no such block), the editor moves to the first block it has: the toolbar never shows an empty block.
 */
export function useKeepFunctionalAvailable(functionalList: readonly FunctionalEntry[]) {
  const store = useFunctionalStore();

  useEffect(() => {
    const [first] = functionalList;
    const { activeFunctionalId, switchFunctional } = store.getState();

    if (first !== undefined && !functionalList.some((entry) => entry.functional.id === activeFunctionalId)) {
      switchFunctional(first.functional.id, { hasHint: false });
    }
  }, [functionalList, store]);
}
