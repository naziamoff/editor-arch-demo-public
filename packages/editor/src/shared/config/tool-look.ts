import type { ComponentType } from "react";
import type { TextKey } from "../i18n/text-dictionary";

/** A toolbar icon: drawn in Phosphor's duotone weight, whose shade the toolbar tints with the tool colour. */
export type ToolIcon = ComponentType<{ weight?: "duotone" }>;

/**
 * How a tool's button looks. Each tool feature exports its own look next to its definition; the surface puts it in
 * its navigation as is or hands the tool a look of its own, so two surfaces may still show one feature differently.
 */
export interface ToolLook {
  labelKey: TextKey;
  /** Second line of the tooltip: what the tool does. */
  descriptionKey: TextKey;
  Icon: ToolIcon;
  /** Tint of the icon's duotone shade. */
  color: string;
  /** Shown in the tooltip only. */
  shortcutKey?: string;
}

/** One button over several tools (its modes): a look of its own, and a name for the mode switch. */
export interface ToolGroupLook extends ToolLook {
  modeLabelKey: TextKey;
}
