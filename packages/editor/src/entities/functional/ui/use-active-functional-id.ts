import { useStore } from "zustand";
import type { FunctionalId } from "../model/functional-store";
import { useFunctionalStore } from "./FunctionalStoreProvider";

export function useActiveFunctionalId(): FunctionalId {
  return useStore(useFunctionalStore(), (state) => state.activeFunctionalId);
}
