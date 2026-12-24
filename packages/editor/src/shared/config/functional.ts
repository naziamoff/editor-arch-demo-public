import { PencilSimpleLineIcon, ShieldCheckIcon, SignatureIcon, SquaresFourIcon, TextboxIcon } from "@phosphor-icons/react";
import type { MessageKey } from "../i18n/messages";
import type { FunctionalId } from "./functional-id";
import type { ToolIcon } from "./tool-look";

export interface FunctionalDefinition {
  id: FunctionalId;
  labelKey: MessageKey;
  /** The rail's tooltip: what the block is for. */
  descriptionKey: MessageKey;
  /**
   * Phosphor in its duotone weight: the rail tints the shade, the left half of the icon, with the block's own color
   * (`$editor-functional-<id>-color`, and its text tone for the active item's lines and label).
   */
  Icon: ToolIcon;
  /** First-time hint under the toolbar; Edit, the block the editor opens in, has none. */
  hint?: { titleKey: MessageKey; textKey: MessageKey };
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

export const FIELDS_FUNCTIONAL: FunctionalDefinition = {
  id: "fields",
  labelKey: "functional.fields.label",
  descriptionKey: "functional.fields.description",
  Icon: TextboxIcon,
  hint: { titleKey: "functional.fields.hintTitle", textKey: "functional.fields.hint" },
};

export const ORGANIZE_FUNCTIONAL: FunctionalDefinition = {
  id: "organize",
  labelKey: "functional.organize.label",
  descriptionKey: "functional.organize.description",
  Icon: SquaresFourIcon,
};

export const PROTECT_FUNCTIONAL: FunctionalDefinition = {
  id: "protect",
  labelKey: "functional.protect.label",
  descriptionKey: "functional.protect.description",
  Icon: ShieldCheckIcon,
  hint: { titleKey: "functional.protect.hintTitle", textKey: "functional.protect.hint" },
};
