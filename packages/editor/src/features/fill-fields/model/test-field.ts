import type { FormFieldObject } from "@editor/document/model/primitive";

/** A field for the tests of this slice: an empty text field unless told otherwise. */
export function testField(id: string, overrides: Partial<FormFieldObject> = {}): FormFieldObject {
  return {
    id,
    type: "form-field",
    fieldKind: "text",
    position: { x: 60, y: 100 },
    width: 150,
    height: 21,
    ordinal: 1,
    name: "",
    required: false,
    fontSize: null,
    hint: "",
    multiline: false,
    radioGroup: null,
    optionList: [],
    dateFormat: null,
    value: "",
    checked: false,
    signature: null,
    ...overrides,
  };
}
