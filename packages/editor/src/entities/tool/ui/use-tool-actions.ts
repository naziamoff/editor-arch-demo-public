import { useToolStore } from "./ToolStoreProvider";

export function useToolActions() {
  const { activateTool, deactivateTool } = useToolStore().getState();

  return { activateTool, deactivateTool };
}
