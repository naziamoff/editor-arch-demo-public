import { createStore } from "zustand/vanilla";

export interface ToolState {
  activeToolId: string | null;
  /** The mode a tool group button reopens; the group itself is opaque here. */
  lastToolIdByGroup: Partial<Record<string, string>>;
  activateTool(toolId: string, toolGroupId?: string): void;
  deactivateTool(): void;
}

export function createToolStore() {
  return createStore<ToolState>()((set) => ({
    activeToolId: null,
    lastToolIdByGroup: {},
    activateTool: (toolId, toolGroupId) =>
      set((state) => ({
        activeToolId: toolId,
        lastToolIdByGroup: toolGroupId === undefined
          ? state.lastToolIdByGroup
          : { ...state.lastToolIdByGroup, [toolGroupId]: toolId },
      })),
    deactivateTool: () => set({ activeToolId: null }),
  }));
}

export type ToolStore = ReturnType<typeof createToolStore>;
