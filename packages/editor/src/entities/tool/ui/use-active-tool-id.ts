import { useStore } from "zustand";
import { useToolStore } from "./ToolStoreProvider";

export function useActiveToolId(): string | null {
  return useStore(useToolStore(), (state) => state.activeToolId);
}
