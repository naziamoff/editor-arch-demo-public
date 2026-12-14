import type { TextKey } from "../i18n/text-dictionary";
import type { ToolIcon } from "./tool-look";

/**
 * A block of tools: an item in the rail, with the tools the toolbar shows while it is active. Which blocks the editor
 * has is the functional entity's (`entities/functional/config/functional-list.ts`); which of them a surface shows,
 * and with which tools, is the surface's navigation.
 */
export interface FunctionalDefinition {
  id: string;
  labelKey: TextKey;
  /** The rail's tooltip: what the block is for. */
  descriptionKey: TextKey;
  /** Phosphor in its duotone weight: the rail tints the shade, the left half of the icon, with `color`. */
  Icon: ToolIcon;
  /** The block's own colour: its icon's shade, the hover tile and the active mark. */
  color: string;
  /** A darker tone of `color` that reads as text on white: the active item's icon lines and label. */
  ink: string;
  /** First-time hint under the toolbar; Edit, the block the editor opens in, has none. */
  hint?: { titleKey: TextKey; textKey: TextKey };
}
