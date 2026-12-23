import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { addFormField } from "./add-form-field";
import { insertFormFieldChange } from "./form-field-changes";

const field = {
  fieldKind: "text" as const,
  position: { x: 225, y: 390 },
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
};

it("inserts the field as one mark", () => {
  expect(insertFormFieldChange.toPrimitiveList({ pageId: "page-2", field })).toEqual([
    { kind: "insert-mark-object", pageId: "page-2", mark: { type: "form-field", ...field } },
  ]);
});

it("tracks a new field once the core accepted it, with its kind and how it got onto the page", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await addFormField({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, { pageId: "page-2", field }, { pageIndex: 1, via: "drag" });

  expect(eventList).toEqual([{ name: "formField.added", payload: { pageIndex: 1, fieldKind: "text", via: "drag" } }]);
});

it("tracks nothing when the core refused the field", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const commitChange = () => Promise.reject(new Error("refused"));

  await expect(addFormField({ commitChange, notifyHostAboutEvent }, { pageId: "page-1", field }, { pageIndex: 0, via: "click" })).rejects.toThrow();
  expect(eventList).toEqual([]);
});
