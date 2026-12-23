import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { duplicateFormField, patchFormField } from "./change-form-field";
import { patchFormFieldChange } from "./form-field-changes";

const field = {
  fieldKind: "text" as const,
  position: { x: 60, y: 129 },
  width: 150,
  height: 21,
  ordinal: 2,
  name: "",
  required: false,
  fontSize: null,
};

it("patches the field as a form-field mark only", () => {
  expect(patchFormFieldChange.toPrimitiveList({ pageId: "page-1", objectId: "f1", patch: { fontSize: 12 } })).toEqual([
    { kind: "patch-mark-object", pageId: "page-1", objectId: "f1", markType: "form-field", patch: { fontSize: 12 } },
  ]);
});

it("tracks which property of the field changed", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await patchFormField({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, { pageId: "page-1", objectId: "f1", patch: { required: true } });

  expect(eventList).toEqual([{ name: "formField.changed", payload: { property: "required" } }]);
});

it("tracks a copy once the core accepted it, with how it was asked for", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await duplicateFormField({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, { pageId: "page-1", field }, { pageIndex: 0, via: "shortcut" });

  expect(eventList).toEqual([{ name: "formField.duplicated", payload: { pageIndex: 0, fieldKind: "text", via: "shortcut" } }]);
});
