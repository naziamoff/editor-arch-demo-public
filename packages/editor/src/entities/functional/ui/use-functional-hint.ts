import { useStore } from "zustand";
import type { FunctionalId } from "../model/functional-store";
import { useFunctionalStore } from "./FunctionalStoreProvider";

/** The block whose first-time hint is showing, or null. */
export function useFunctionalHint(): FunctionalId | null {
  return useStore(useFunctionalStore(), (state) => state.hintFunctionalId);
}
