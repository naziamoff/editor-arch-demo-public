import type { MessageKey } from "../i18n/messages";
import type { FeatureDefinition, ToolBehaviour } from "./feature-definition";
import type { FunctionalDefinition } from "./functional";
import type { ToolGroupLook, ToolLook } from "./tool-look";

/**
 * A surface's navigation: which tools it shows, in which block, in what order and with what look. The surface
 * declares it and hands it to the widgets that render it (the rail, the toolbar); features only say what they do.
 */

/** A feature that is a tool. */
type ToolFeature = FeatureDefinition & { tool: ToolBehaviour };

export interface ToolEntry {
  kind: "tool";
  feature: ToolFeature;
  look: ToolLook;
}

export interface ToolModeEntry {
  feature: ToolFeature;
  /** Its name in the group's mode switch. */
  labelKey: MessageKey;
}

/** One button over several tools; the tool entity remembers the last mode under `id`. */
export interface ToolGroupEntry {
  kind: "tool-group";
  id: string;
  look: ToolGroupLook;
  modeList: readonly ToolModeEntry[];
}

export type NavigationToolEntry = ToolEntry | ToolGroupEntry;

/** A feature that acts on whole pages. */
export type PageActionFeature = FeatureDefinition & { PageAction: NonNullable<FeatureDefinition["PageAction"]> };

/** A feature that moves whole pages. */
export type PageMoveFeature = FeatureDefinition & { usePageMove: NonNullable<FeatureDefinition["usePageMove"]> };

/** A block of tools: an item in the rail, and the tools the toolbar shows while it is active. */
export interface FunctionalEntry {
  functional: FunctionalDefinition;
  toolList: readonly NavigationToolEntry[];
  /**
   * Makes the block a page block: instead of the pages and the toolbar, the workspace shows every page as a card in a
   * grid, and these actions, in order, act on the selected ones.
   */
  pageActionList?: readonly PageActionFeature[];
  /** In a page block: lets the pages be dragged, or moved with the keyboard, to a new place. */
  pageMove?: PageMoveFeature;
}
