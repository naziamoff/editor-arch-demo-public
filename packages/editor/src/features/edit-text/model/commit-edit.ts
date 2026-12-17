import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { editTextChange, type EditTextPayload } from "./edit-text-change";

interface CommitEditDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitTextEdit({ submitChange, notifyHostAboutEvent }: CommitEditDeps, payload: EditTextPayload, pageIndex: number) {
  await submitChange(editTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.text.edited, { pageIndex, length: payload.text.length, origin: "file" });
}
