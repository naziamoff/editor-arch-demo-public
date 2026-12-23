import { describe, expect, it } from "vitest";
import { formFieldName, uniqueFormFieldNames } from "./form-field-name";

describe("formFieldName", () => {
  it("is the author's name, or the field's kind and number until it has one", () => {
    expect(formFieldName({ fieldKind: "text", ordinal: 2, name: "" })).toBe("Text 2");
    expect(formFieldName({ fieldKind: "text", ordinal: 2, name: "   " })).toBe("Text 2");
    expect(formFieldName({ fieldKind: "text", ordinal: 2, name: " Tax ID " })).toBe("Tax ID");
  });

  it("keeps a period out, so the viewer does not nest the field under another", () => {
    expect(formFieldName({ fieldKind: "text", ordinal: 1, name: "Invoice.email" })).toBe("Invoice email");
  });
});

describe("uniqueFormFieldNames", () => {
  it("keeps the first of a name and numbers the next ones past any name already taken", () => {
    expect(uniqueFormFieldNames(["Name", "Name", "Name 2", "Email", "Name"])).toEqual(["Name", "Name 2", "Name 2 2", "Email", "Name 3"]);
  });
});
