import type { ComponentType } from "react";

/** A toolbar icon: drawn in Phosphor's duotone weight, whose shade the toolbar tints with the tool colour. */
export type ToolIcon = ComponentType<{ weight?: "duotone" }>;

/**
 * How a tool's button looks. Each tool feature exports its own look next to its definition; the surface puts it in
 * its navigation as is or hands the tool a look of its own, so two surfaces may still show one feature differently.
 * Keys are the owner's text keys: the look's owner checks them against its own texts.
 */
export interface ToolLook<TKey extends string = string> {
  labelKey: TKey;
  /** Second line of the tooltip: what the tool does. */
  descriptionKey: TKey;
  Icon: ToolIcon;
  /** Tint of the icon's duotone shade. */
  color: string;
  /** Shown in the tooltip only. */
  shortcutKey?: string;
}

/** One button over several tools (its modes): a look of its own, and a name for the mode switch. */
export interface ToolGroupLook<TKey extends string = string> extends ToolLook<TKey> {
  modeLabelKey: TKey;
}
