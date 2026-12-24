import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { editTextChange, type EditTextPayload } from "./edit-text-change";

interface CommitEditDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitTextEdit<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitEditDeps<TDone>,
  payload: EditTextPayload,
  pageIndex: number,
): Promise<TDone> {
  const done = await submitChange(editTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.text.edited, { pageIndex, length: payload.text.length, origin: "file" });

  return done;
}
