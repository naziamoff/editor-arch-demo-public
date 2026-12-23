import type { ChangeKind } from "@editor/document/model/change-kind";
import type { FormFieldFields, FormFieldObject, ObjectId, PageId, Point } from "@editor/document/model/primitive";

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
export type FormFieldPatch = Partial<Pick<FormFieldObject, "required" | "fontSize" | "name" | "hint" | "multiline" | "radioGroup" | "optionList" | "dateFormat">>;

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

/** The plus by a radio group: a new button of the group, put next to its last one. */
export const addRadioOptionChange: ChangeKind<InsertFormFieldPayload> = {
  type: "add-radio-option",
  toPrimitiveList: insertFormFieldChange.toPrimitiveList,
};

export interface MoveRadioGroupPayload {
  pageId: PageId;
  moveList: readonly { objectId: ObjectId; position: Point }[];
}

/** A group's frame dragged: every button of the group on the page moves, as one change. */
export const moveRadioGroupChange: ChangeKind<MoveRadioGroupPayload> = {
  type: "move-radio-group",
  toPrimitiveList: ({ pageId, moveList }) => moveList.map(({ objectId, position }) => ({ kind: "move-object", pageId, objectId, position })),
};

export interface SetRadioGroupRequiredPayload {
  buttonList: readonly { pageId: PageId; objectId: ObjectId }[];
  required: boolean;
}

/** Required belongs to the whole group: every button of it, on every page, as one change. */
export const setRadioGroupRequiredChange: ChangeKind<SetRadioGroupRequiredPayload> = {
  type: "set-radio-group-required",
  toPrimitiveList: ({ buttonList, required }) =>
    buttonList.map(({ pageId, objectId }) => ({ kind: "patch-mark-object", pageId, objectId, markType: "form-field", patch: { required } })),
};
