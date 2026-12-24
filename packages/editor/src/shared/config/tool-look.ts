import {
  CalendarBlankIcon,
  HighlighterIcon,
  LockSimpleIcon,
  NotePencilIcon,
  ScanIcon,
  PencilSimpleIcon,
  PlusSquareIcon,
  SignatureIcon,
  TextAaIcon,
  TextTIcon,
} from "@phosphor-icons/react";
import type { ComponentType } from "react";
import type { ToolTint } from "@editor/ui-kit/ToolbarButton";
import type { MessageKey } from "../i18n/messages";
import { ShapesIcon } from "../ui/ShapesIcon";

/** A toolbar icon: drawn in Phosphor's duotone weight, whose shade the toolbar tints with the tool's tint. */
export type ToolIcon = ComponentType<{ weight?: "duotone" }>;

/**
 * How a tool's button looks. A surface hands a look to each tool it places in its toolbar; the feature behind the
 * tool knows none of this, so two surfaces may show one feature differently.
 */
export interface ToolLook {
  labelKey: MessageKey;
  /** Second line of the tooltip: what the tool does. */
  descriptionKey: MessageKey;
  Icon: ToolIcon;
  /** Tint of the icon's duotone shade: a tool tint token. */
  tint: ToolTint;
  /** Shown in the tooltip only. */
  shortcutKey?: string;
}

/** One button over several tools (its modes): a look of its own, and a name for the mode switch. */
export interface ToolGroupLook extends ToolLook {
  modeLabelKey: MessageKey;
}

export const ADD_TEXT_LOOK: ToolLook = {
  labelKey: "addText.toolLabel",
  descriptionKey: "addText.toolDescription",
  Icon: TextTIcon,
  tint: 7,
  shortcutKey: "T",
};

export const SHAPES_LOOK: ToolLook = {
  labelKey: "shapes.toolLabel",
  descriptionKey: "shapes.toolDescription",
  Icon: ShapesIcon,
  tint: 4,
  shortcutKey: "S",
};

export const DRAW_LOOK: ToolLook = {
  labelKey: "draw.toolLabel",
  descriptionKey: "draw.toolDescription",
  Icon: PencilSimpleIcon,
  tint: 5,
  shortcutKey: "D",
};

export const HIGHLIGHT_LOOK: ToolGroupLook = {
  labelKey: "highlight.toolLabel",
  descriptionKey: "highlight.toolDescription",
  modeLabelKey: "highlight.modeLabel",
  Icon: HighlighterIcon,
  tint: 6,
  shortcutKey: "U",
};

export const SIGN_SIGNATURE_LOOK: ToolLook = {
  labelKey: "signSignature.toolLabel",
  descriptionKey: "signSignature.toolDescription",
  Icon: SignatureIcon,
  tint: 2,
  shortcutKey: "S",
};

export const SIGN_INITIALS_LOOK: ToolLook = {
  labelKey: "signInitials.toolLabel",
  descriptionKey: "signInitials.toolDescription",
  Icon: TextAaIcon,
  tint: 1,
  shortcutKey: "I",
};

export const SIGN_DATE_LOOK: ToolLook = {
  labelKey: "signDate.toolLabel",
  descriptionKey: "signDate.toolDescription",
  Icon: CalendarBlankIcon,
  tint: 4,
  shortcutKey: "D",
};

export const FILL_FIELDS_LOOK: ToolLook = {
  labelKey: "fillFields.toolLabel",
  descriptionKey: "fillFields.toolDescription",
  Icon: NotePencilIcon,
  tint: 5,
  shortcutKey: "F",
};

export const DETECT_FIELDS_LOOK: ToolLook = {
  labelKey: "detectFields.toolLabel",
  descriptionKey: "detectFields.toolDescription",
  Icon: ScanIcon,
  tint: 3,
};

export const ADD_FIELDS_LOOK: ToolLook = {
  labelKey: "addFields.toolLabel",
  descriptionKey: "addFields.toolDescription",
  Icon: PlusSquareIcon,
  tint: 2,
  shortcutKey: "A",
};

export const PASSWORD_LOOK: ToolLook = {
  labelKey: "password.toolLabel",
  descriptionKey: "password.toolDescription",
  Icon: LockSimpleIcon,
  tint: 3,
  shortcutKey: "P",
};
