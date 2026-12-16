import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/analytics/event-catalog";
import { editTextChange, type EditTextPayload } from "./edit-text-change";

interface CommitEditDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitTextEdit({ commitChange, notifyHostAboutEvent }: CommitEditDeps, payload: EditTextPayload, pageIndex: number) {
  await commitChange(editTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.text.edited, { pageIndex, length: payload.text.length, origin: "file" });
}
