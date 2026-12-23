import type { ChangeKind } from "@editor/document/model/change-kind";
import type { FormFieldFields, FormFieldObject, ObjectId, PageId } from "@editor/document/model/primitive";

export interface InsertFormFieldPayload {
  pageId: PageId;
  field: FormFieldFields;
}

export const insertFormFieldChange: ChangeKind<InsertFormFieldPayload> = {
  type: "insert-form-field",
  toPrimitiveList: ({ pageId, field }) => [{ kind: "insert-mark-object", pageId, mark: { type: "form-field", ...field } }],
};

/** The copy of a field, put next to it: the same mark as a new one, under its own name in the history. */
export const duplicateFormFieldChange: ChangeKind<InsertFormFieldPayload> = {
  type: "duplicate-form-field",
  toPrimitiveList: insertFormFieldChange.toPrimitiveList,
};

/** What the field's bar and its settings change. Its kind, place and number stay. */
export type FormFieldPatch = Partial<Pick<FormFieldObject, "required" | "fontSize" | "name" | "hint" | "multiline">>;

export interface PatchFormFieldPayload {
  pageId: PageId;
  objectId: ObjectId;
  patch: FormFieldPatch;
}

export const patchFormFieldChange: ChangeKind<PatchFormFieldPayload> = {
  type: "patch-form-field",
  toPrimitiveList: ({ pageId, objectId, patch }) => [{ kind: "patch-mark-object", pageId, objectId, markType: "form-field", patch }],
};

export interface RemoveFormFieldPayload {
  pageId: PageId;
  objectId: ObjectId;
}

/** Cut: the field goes to the clipboard and off the page. */
export const cutFormFieldChange: ChangeKind<RemoveFormFieldPayload> = {
  type: "cut-form-field",
  toPrimitiveList: ({ pageId, objectId }) => [{ kind: "remove-object", pageId, objectId }],
};

export const pasteFormFieldChange: ChangeKind<InsertFormFieldPayload> = {
  type: "paste-form-field",
  toPrimitiveList: insertFormFieldChange.toPrimitiveList,
};

/** Delete from the panel's list of fields. */
export const deleteFormFieldChange: ChangeKind<RemoveFormFieldPayload> = {
  type: "delete-form-field",
  toPrimitiveList: cutFormFieldChange.toPrimitiveList,
};
