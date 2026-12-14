import { PencilSimpleLineIcon, SignatureIcon } from "@phosphor-icons/react";
import type { TextKey } from "../i18n/text-dictionary";
import type { FunctionalId } from "./functional-id";
import type { ToolIcon } from "./tool-look";

export interface FunctionalDefinition {
  id: FunctionalId;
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

export const EDIT_FUNCTIONAL: FunctionalDefinition = {
  id: "edit",
  labelKey: "functional.edit.label",
  descriptionKey: "functional.edit.description",
  Icon: PencilSimpleLineIcon,
  color: "#774FFF",
  ink: "#6440F0",
};

export const SIGN_FUNCTIONAL: FunctionalDefinition = {
  id: "sign",
  labelKey: "functional.sign.label",
  descriptionKey: "functional.sign.description",
  Icon: SignatureIcon,
  color: "#4C70E6",
  ink: "#3555D1",
  hint: { titleKey: "functional.sign.hintTitle", textKey: "functional.sign.hint" },
};
