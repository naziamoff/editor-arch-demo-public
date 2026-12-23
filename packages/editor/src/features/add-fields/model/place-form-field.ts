import { DEFAULT_DATE_FORMAT } from "@/shared/lib/date-format";
import type { FormFieldFields, FormFieldKind, ObjectBounds, PageObject, Point } from "@editor/document/model/primitive";

/** A new field keeps this far from the page's edges, in page units. */
export const PAGE_MARGIN = 6;

/** The next number for a field of `kind`: one past the highest any field of that kind has in the document. */
export function nextOrdinal(objectList: readonly PageObject[], kind: FormFieldKind): number {
  return objectList.reduce(
    (highest, pageObject) => (pageObject.type === "form-field" && pageObject.fieldKind === kind ? Math.max(highest, pageObject.ordinal) : highest),
    0,
  ) + 1;
}

/**
 * A new field of `kind` and `size`, centred on `center` and kept inside the page: where the pointer let go of the
 * card, or where the card was clicked on the page. Rounded, so the box sits on whole page units. A radio button
 * starts a group of its own, `radioGroup`; a date field writes the day as MM/DD/YYYY until told otherwise.
 */
export function placeFormField(
  kind: FormFieldKind,
  size: ObjectBounds,
  center: Point,
  page: ObjectBounds,
  ordinal: number,
  radioGroup: number | null = null,
): FormFieldFields {
  const clamp = (value: number, room: number) => Math.round(Math.max(PAGE_MARGIN, Math.min(room - PAGE_MARGIN, value)));

  return {
    fieldKind: kind,
    position: { x: clamp(center.x - size.width / 2, page.width - size.width), y: clamp(center.y - size.height / 2, page.height - size.height) },
    width: size.width,
    height: size.height,
    ordinal,
    name: "",
    required: false,
    fontSize: null,
    hint: "",
    multiline: false,
    radioGroup: kind === "radio" ? radioGroup : null,
    optionList: [],
    dateFormat: kind === "date" ? DEFAULT_DATE_FORMAT : null,
    value: "",
    checked: false,
    signature: null,
  };
}
