import { CalendarIcon, CaretCircleDownIcon, CheckSquareIcon, RadioButtonIcon, SignatureIcon, TextboxIcon } from "@phosphor-icons/react";
import type { FormFieldKind } from "@editor/document/model/primitive";
import type { ToolTint } from "@editor/ui-kit/ToolbarButton";
import type { MessageKey } from "@/shared/i18n/messages";
import type { ToolIcon } from "@/shared/config/tool-look";

/** A kind of field as the Add fields panel offers it: its card, the tip by the pointer, and the box it gets. */
export interface FormFieldKindEntry {
  kind: FormFieldKind;
  labelKey: MessageKey;
  /** Beside the pointer while the card waits for a click on the page. */
  cursorTipKey: MessageKey<"addFields">;
  /** Phosphor in its duotone weight; the shade takes `tint`, as the toolbar's icons do. */
  Icon: ToolIcon;
  tint: ToolTint;
  /** The box a new field gets, in page units. */
  width: number;
  height: number;
}

/** The kinds in the order the panel shows them. */
export const FORM_FIELD_KIND_LIST: readonly FormFieldKindEntry[] = [
  { kind: "text", labelKey: "formField.kind.text", cursorTipKey: "cursorTip.text", Icon: TextboxIcon, tint: 2, width: 150, height: 21 },
  { kind: "checkbox", labelKey: "formField.kind.checkbox", cursorTipKey: "cursorTip.checkbox", Icon: CheckSquareIcon, tint: 5, width: 14, height: 14 },
  { kind: "radio", labelKey: "formField.kind.radio", cursorTipKey: "cursorTip.radio", Icon: RadioButtonIcon, tint: 6, width: 14, height: 14 },
  { kind: "dropdown", labelKey: "formField.kind.dropdown", cursorTipKey: "cursorTip.dropdown", Icon: CaretCircleDownIcon, tint: 3, width: 150, height: 21 },
  { kind: "date", labelKey: "formField.kind.date", cursorTipKey: "cursorTip.date", Icon: CalendarIcon, tint: 1, width: 105, height: 21 },
  { kind: "signature", labelKey: "formField.kind.signature", cursorTipKey: "cursorTip.signature", Icon: SignatureIcon, tint: 4, width: 150, height: 33 },
];
