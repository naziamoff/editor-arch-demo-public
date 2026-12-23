import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { insertFormFieldChange, type InsertFormFieldPayload } from "./form-field-changes";

/** How the field got onto the page: the card dragged there, the card then the page clicked, or Enter on the card. */
export type AddFormFieldVia = "drag" | "click" | "keyboard";

interface AddFormFieldDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function addFormField(
  { commitChange, notifyHostAboutEvent }: AddFormFieldDeps,
  payload: InsertFormFieldPayload,
  eventFields: { pageIndex: number; via: AddFormFieldVia },
) {
  await commitChange(insertFormFieldChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.formField.added, { ...eventFields, fieldKind: payload.field.fieldKind });
}
