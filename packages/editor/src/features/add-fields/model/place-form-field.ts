import type { FormFieldFields, FormFieldKind, ObjectBounds, PageObject, PageTurn, Point } from "@editor/document/model/primitive";
import { DEFAULT_DATE_FORMAT } from "@/shared/lib/date-format";
import { turnedSize, uprightRotationOf } from "@/shared/lib/page-turn";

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
 * starts a group of its own, `radioGroup`; a date field writes the day as MM/DD/YYYY until told otherwise. On a page
 * turned by `turn` the field is turned back, so it stands upright as the page is shown, and the box it then takes is
 * what stays inside the page.
 */
export function placeFormField(
  kind: FormFieldKind,
  size: ObjectBounds,
  center: Point,
  page: ObjectBounds,
  ordinal: number,
  radioGroup: number | null = null,
  turn: PageTurn = 0,
): FormFieldFields {
  const clamp = (value: number, room: number) => Math.round(Math.max(PAGE_MARGIN, Math.min(room - PAGE_MARGIN, value)));
  const footprint = turnedSize(size, turn);
  const footprintX = clamp(center.x - footprint.width / 2, page.width - footprint.width);
  const footprintY = clamp(center.y - footprint.height / 2, page.height - footprint.height);
  const rotation = uprightRotationOf(turn);

  return {
    fieldKind: kind,
    position: {
      x: Math.round(footprintX + (footprint.width - size.width) / 2),
      y: Math.round(footprintY + (footprint.height - size.height) / 2),
    },
    ...(rotation === 0 ? {} : { rotation }),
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
