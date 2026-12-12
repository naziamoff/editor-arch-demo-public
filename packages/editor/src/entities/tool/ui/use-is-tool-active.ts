import { useStore } from "zustand";
import { useToolStore } from "./ToolStoreProvider";

export function useIsToolActive(toolId: string): boolean {
  const store = useToolStore();

  return useStore(store, (state) => state.activeToolId === toolId);
}
