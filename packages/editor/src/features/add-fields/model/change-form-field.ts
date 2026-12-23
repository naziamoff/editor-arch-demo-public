import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import type { FormFieldKind } from "@editor/document/model/primitive";
import {
  addRadioOptionChange,
  cutFormFieldChange,
  deleteFormFieldChange,
  duplicateFormFieldChange,
  moveRadioGroupChange,
  pasteFormFieldChange,
  setRadioGroupRequiredChange,
  patchFormFieldChange,
  type FormFieldPatch,
  type InsertFormFieldPayload,
  type MoveRadioGroupPayload,
  type PatchFormFieldPayload,
  type RemoveFormFieldPayload,
  type SetRadioGroupRequiredPayload,
} from "./form-field-changes";

interface ChangeFormFieldDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** One control of the field's bar changes one property: one undo step, one event. */
export async function patchFormField({ commitChange, notifyHostAboutEvent }: ChangeFormFieldDeps, payload: PatchFormFieldPayload) {
  await commitChange(patchFormFieldChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof FormFieldPatch)[]) {
    notifyHostAboutEvent(EDITOR_EVENTS.formField.changed, { property });
  }
}

/** Whether the copy came from the bar's button or from ⌘D / Ctrl+D. */
export type DuplicateFormFieldVia = "button" | "shortcut";

export async function duplicateFormField(
  { commitChange, notifyHostAboutEvent }: ChangeFormFieldDeps,
  payload: InsertFormFieldPayload,
  eventFields: { pageIndex: number; via: DuplicateFormFieldVia },
) {
  await commitChange(duplicateFormFieldChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.formField.duplicated, { ...eventFields, fieldKind: payload.field.fieldKind });
}

export async function cutFormField(
  { commitChange, notifyHostAboutEvent }: ChangeFormFieldDeps,
  payload: RemoveFormFieldPayload,
  eventFields: { pageIndex: number; fieldKind: FormFieldKind },
) {
  await commitChange(cutFormFieldChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.formField.cut, eventFields);
}

export async function pasteFormField(
  { commitChange, notifyHostAboutEvent }: ChangeFormFieldDeps,
  payload: InsertFormFieldPayload,
  eventFields: { pageIndex: number },
) {
  await commitChange(pasteFormFieldChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.formField.pasted, { ...eventFields, fieldKind: payload.field.fieldKind });
}

/** The field goes from the list's row; the host hears it as any other deleted object. */
export async function deleteFormField(
  { commitChange, notifyHostAboutEvent }: ChangeFormFieldDeps,
  payload: RemoveFormFieldPayload,
  pageIndex: number,
) {
  await commitChange(deleteFormFieldChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.deleted, { pageIndex });
}

export async function addRadioOption(
  { commitChange, notifyHostAboutEvent }: ChangeFormFieldDeps,
  payload: InsertFormFieldPayload,
  eventFields: { pageIndex: number },
) {
  await commitChange(addRadioOptionChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.formField.optionAdded, eventFields);
}

export async function moveRadioGroup(
  { commitChange, notifyHostAboutEvent }: ChangeFormFieldDeps,
  payload: MoveRadioGroupPayload,
  eventFields: { pageIndex: number },
) {
  await commitChange(moveRadioGroupChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.formField.groupMoved, { ...eventFields, buttonCount: payload.moveList.length });
}

export async function setRadioGroupRequired({ commitChange, notifyHostAboutEvent }: ChangeFormFieldDeps, payload: SetRadioGroupRequiredPayload) {
  await commitChange(setRadioGroupRequiredChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.formField.changed, { property: "required" });
}
