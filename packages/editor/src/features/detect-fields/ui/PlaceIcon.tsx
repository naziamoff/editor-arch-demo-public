import { CalendarIcon, CheckSquareIcon, SignatureIcon, TextboxIcon } from "@phosphor-icons/react";
import type { FormFieldKind } from "@editor/document/model/primitive";

/** The kinds a search finds, by the icon their Add fields card has. */
const ICON_BY_KIND: Partial<Record<FormFieldKind, typeof TextboxIcon>> = {
  text: TextboxIcon,
  checkbox: CheckSquareIcon,
  date: CalendarIcon,
  signature: SignatureIcon,
};

export function PlaceIcon({ kind }: { kind: FormFieldKind }) {
  const Icon = ICON_BY_KIND[kind] ?? TextboxIcon;

  return <Icon size={16} weight="duotone" aria-hidden />;
}
