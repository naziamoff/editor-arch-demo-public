import { useStore } from "zustand";
import type { FunctionalId } from "@/shared/config/functional-id";
import { useFunctionalStore } from "./FunctionalStoreProvider";

export function useActiveFunctionalId(): FunctionalId {
  return useStore(useFunctionalStore(), (state) => state.activeFunctionalId);
}
