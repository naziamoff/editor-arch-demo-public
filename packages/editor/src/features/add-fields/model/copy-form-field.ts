import type { FormFieldFields, FormFieldObject, ObjectBounds, PageTurn } from "@editor/document/model/primitive";
import { positionForShownAt, shownFootprintOf, shownPageOf } from "./shown-frame";

/** Between a field and its copy, in page units. */
export const COPY_GAP = 8;

/**
 * A copy of `field` with the next number of its kind: right under it, or right above it when there is no room
 * below on the page. It keeps the name, size, turn and settings; the export tells two equal names apart ("Company 2").
 * Under and above are as the page is shown, turned by `turn`.
 */
export function copyFormField(field: FormFieldObject, page: ObjectBounds, ordinal: number, turn: PageTurn = 0): FormFieldFields {
  const shown = shownFootprintOf(field, page, turn);
  const shownPage = shownPageOf(page, turn);
  const below = shown.y + shown.height + COPY_GAP;
  const fitsBelow = below + shown.height <= shownPage.height;
  const shownAt = { x: shown.x, y: fitsBelow ? below : Math.max(0, shown.y - shown.height - COPY_GAP) };

  return {
    fieldKind: field.fieldKind,
    position: positionForShownAt(shownAt, field, page, turn),
    ...(field.rotation === undefined ? {} : { rotation: field.rotation }),
    width: field.width,
    height: field.height,
    ordinal,
    name: field.name,
    required: field.required,
    fontSize: field.fontSize,
    hint: field.hint,
    multiline: field.multiline,
    radioGroup: field.radioGroup,
    optionList: field.optionList,
    dateFormat: field.dateFormat,
    // A copy is a new place to fill in.
    value: "",
    checked: false,
    signature: null,
  };
}
