import { useStore } from "zustand";
import { useToolStore } from "./ToolStoreProvider";

export function useLastToolId(toolGroupId: string): string | undefined {
  return useStore(useToolStore(), (state) => state.lastToolIdByGroup[toolGroupId]);
}
