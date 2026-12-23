import type { FormFieldFields, FormFieldObject, ObjectBounds } from "@editor/document/model/primitive";

/** Between a field and its copy, in page units. */
export const COPY_GAP = 8;

/**
 * A copy of `field` with the next number of its kind: right under it, or right above it when there is no room
 * below on the page. It keeps the name, size and settings; the export tells two equal names apart ("Company 2").
 */
export function copyFormField(field: FormFieldObject, page: ObjectBounds, ordinal: number): FormFieldFields {
  const below = field.position.y + field.height + COPY_GAP;
  const fitsBelow = below + field.height <= page.height;

  return {
    fieldKind: field.fieldKind,
    position: { x: field.position.x, y: fitsBelow ? below : Math.max(0, field.position.y - field.height - COPY_GAP) },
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
