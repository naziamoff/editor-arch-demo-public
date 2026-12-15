import { PencilSimpleLineIcon, SignatureIcon } from "@phosphor-icons/react";
import type { TextKey } from "../i18n/text-dictionary";
import type { FunctionalId } from "./functional-id";
import type { ToolIcon } from "./tool-look";

export interface FunctionalDefinition {
  id: FunctionalId;
  labelKey: TextKey;
  /** The rail's tooltip: what the block is for. */
  descriptionKey: TextKey;
  /**
   * Phosphor in its duotone weight: the rail tints the shade, the left half of the icon, with the block's own color
   * (`$editor-functional-<id>-color`, and its text tone for the active item's lines and label).
   */
  Icon: ToolIcon;
  /** First-time hint under the toolbar; Edit, the block the editor opens in, has none. */
  hint?: { titleKey: TextKey; textKey: TextKey };
}

export const EDIT_FUNCTIONAL: FunctionalDefinition = {
  id: "edit",
  labelKey: "functional.edit.label",
  descriptionKey: "functional.edit.description",
  Icon: PencilSimpleLineIcon,
};

export const SIGN_FUNCTIONAL: FunctionalDefinition = {
  id: "sign",
  labelKey: "functional.sign.label",
  descriptionKey: "functional.sign.description",
  Icon: SignatureIcon,
  hint: { titleKey: "functional.sign.hintTitle", textKey: "functional.sign.hint" },
};
