import { expect, it } from "vitest";
import type { FormFieldObject, PageObject } from "@editor/document/model/primitive";
import { listFormFields } from "./list-form-fields";

const field = (id: string): FormFieldObject => ({
  id,
  type: "form-field",
  fieldKind: "text",
  position: { x: 0, y: 0 },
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
});

const highlight: PageObject = { id: "h", type: "highlight", position: { x: 0, y: 0 }, width: 1, height: 1, color: "#ff0" };

it("lists the fields page by page, in each page's order, and nothing else", () => {
  const pageById = {
    "page-1": { objectList: [field("b"), highlight, field("a")] },
    "page-2": { objectList: [] },
    "page-3": { objectList: [field("c")] },
  };

  expect(listFormFields(["page-1", "page-2", "page-3"], pageById).map(({ pageIndex, field: { id } }) => [pageIndex, id])).toEqual([
    [0, "b"],
    [0, "a"],
    [2, "c"],
  ]);
});
