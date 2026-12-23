import { describe, expect, it } from "vitest";
import type { FormFieldObject } from "@editor/document/model/primitive";
import { copyFormField } from "./copy-form-field";

const page = { width: 612, height: 792 };

const field = (y: number): FormFieldObject => ({
  id: "form-field-1",
  type: "form-field",
  fieldKind: "text",
  position: { x: 60, y },
  width: 150,
  height: 21,
  ordinal: 1,
  name: "Company",
  required: true,
  fontSize: 12,
  hint: "",
  multiline: false,
  radioGroup: null,
  optionList: [],
  dateFormat: null,
  value: "",
  checked: false,
  signature: null,
});

describe("copyFormField", () => {
  it("puts the copy right under the field, with the next number and the same settings", () => {
    expect(copyFormField(field(100), page, 4)).toEqual({
      fieldKind: "text",
      position: { x: 60, y: 129 },
      width: 150,
      height: 21,
      ordinal: 4,
      name: "Company",
      required: true,
      fontSize: 12,
      hint: "",
      multiline: false,
      radioGroup: null,
      optionList: [],
      dateFormat: null,
      value: "",
      checked: false,
      signature: null,
    });
  });

  it("puts it above when there is no room under the field", () => {
    expect(copyFormField(field(760), page, 2).position).toEqual({ x: 60, y: 731 });
  });
});
