import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import {
  duplicateFormFieldChange,
  patchFormFieldChange,
  type FormFieldPatch,
  type InsertFormFieldPayload,
  type PatchFormFieldPayload,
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
