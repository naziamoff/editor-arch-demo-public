import { describe, expect, it } from "vitest";
import type { FormFieldObject } from "@editor/document/model/primitive";
import { pastePosition, pastedFormField } from "./field-clip";

const page = { width: 612, height: 792 };

const field = (x: number, y: number, ordinal = 1): FormFieldObject => ({
  id: `form-field-${ordinal}`,
  type: "form-field",
  fieldKind: "text",
  position: { x, y },
  width: 150,
  height: 21,
  ordinal,
  name: "",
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

describe("pastePosition", () => {
  it("keeps the copied field's place while it is on screen and free", () => {
    expect(pastePosition(field(60, 100), { x: 0, y: 0, width: 612, height: 400 }, [], page)).toEqual({ x: 60, y: 100 });
  });

  it("steps down a field and a gap past each field already there", () => {
    const taken = [{ x: 60, y: 100 }, { x: 60, y: 129 }];

    expect(pastePosition(field(60, 100), null, taken, page)).toEqual({ x: 60, y: 158 });
  });

  it("steps up at the foot of the page", () => {
    expect(pastePosition(field(60, 760), null, [{ x: 60, y: 760 }], page)).toEqual({ x: 60, y: 731 });
  });

  it("goes to the middle of the part on screen when the field's place is scrolled away", () => {
    expect(pastePosition(field(60, 100), { x: 0, y: 400, width: 612, height: 300 }, [], page)).toEqual({ x: 231, y: 540 });
  });
});

describe("pastedFormField", () => {
  it("takes the next number while the copied field stands", () => {
    const original = field(60, 100, 2);

    expect(pastedFormField(original, { x: 60, y: 129 }, [original], 3)).toMatchObject({ ordinal: 3, position: { x: 60, y: 129 }, required: true, fontSize: 12, hint: "", multiline: false, radioGroup: null, optionList: [], dateFormat: null, value: "", checked: false, signature: null });
  });

  it("gets its own number back after Cut", () => {
    expect(pastedFormField(field(60, 100, 2), { x: 60, y: 100 }, [], 1).ordinal).toBe(2);
  });
});
