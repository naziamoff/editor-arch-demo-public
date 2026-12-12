import { HighlighterIcon } from "@phosphor-icons/react";
import type { ComponentType } from "react";
import type { TextKey } from "../i18n/text-dictionary";

/** A toolbar icon: drawn in Phosphor's duotone weight, whose shade the toolbar tints with the tool colour. */
export type ToolIcon = ComponentType<{ weight?: "duotone" }>;

/**
 * A tool group is one toolbar button over several tool features (its modes).
 * It is presentation only: no code, state or behaviour of its own — features keep all of that.
 */
export type ToolGroupId = "highlight";

export interface ToolGroupDefinition {
  labelKey: TextKey;
  descriptionKey: TextKey;
  /** Accessible name of the mode switch. */
  modeLabelKey: TextKey;
  Icon: ToolIcon;
  color: string;
  shortcutKey?: string;
}

export const TOOL_GROUP_BY_ID: Record<ToolGroupId, ToolGroupDefinition> = {
  highlight: {
    labelKey: "highlight.toolLabel",
    descriptionKey: "highlight.toolDescription",
    modeLabelKey: "highlight.modeLabel",
    Icon: HighlighterIcon,
    color: "#F5B800",
    shortcutKey: "U",
  },
};
