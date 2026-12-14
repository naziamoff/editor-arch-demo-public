import type { ToolModeEntry } from "@/shared/config/navigation";

export interface ToolGroupState {
  /** The mode the group button points at: the active one, else the last used, else the first enabled. */
  currentMode: ToolModeEntry;
  isActive: boolean;
}

export function resolveToolGroupState(
  modeList: readonly ToolModeEntry[],
  activeToolId: string | null,
  lastToolId: string | undefined,
): ToolGroupState | null {
  const activeMode = modeList.find((mode) => mode.feature.id === activeToolId);
  const currentMode = activeMode ?? modeList.find((mode) => mode.feature.id === lastToolId) ?? modeList[0];

  return currentMode === undefined ? null : { currentMode, isActive: activeMode !== undefined };
}
