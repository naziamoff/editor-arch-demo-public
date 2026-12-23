import type { ToolBehaviour } from "@/shared/config/feature-definition";
import type { FunctionalEntry } from "@/shared/config/navigation";
import type { ToolLook } from "@/shared/config/tool-look";

export interface PanelTool {
  featureId: string;
  look: ToolLook;
  ToolPanel: NonNullable<ToolBehaviour["ToolPanel"]>;
}

/** The active tool, when it has a panel, with the look the navigation gives it (a group's own look for its modes). */
export function findPanelTool(functionalList: readonly FunctionalEntry[], activeToolId: string | null): PanelTool | null {
  if (activeToolId === null) return null;

  for (const { toolList } of functionalList) {
    for (const tool of toolList) {
      const featureList = tool.kind === "tool" ? [tool.feature] : tool.modeList.map((mode) => mode.feature);
      const feature = featureList.find((candidate) => candidate.id === activeToolId);
      const ToolPanel = feature?.tool.ToolPanel;

      if (feature !== undefined && ToolPanel !== undefined) return { featureId: feature.id, look: tool.look, ToolPanel };
    }
  }

  return null;
}
