import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { addTextChange, type AddTextPayload } from "./add-text-change";
import { editOwnTextChange, type EditOwnTextPayload } from "./edit-own-text-change";

interface CommitTextDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

function textLength(lineList: string[]): number {
  return lineList.join(" ").length;
}

/** Adds the text; the event goes out only once the core accepted the change. */
export async function commitNewText({ submitChange, notifyHostAboutEvent }: CommitTextDeps, payload: AddTextPayload, pageIndex: number) {
  await submitChange(addTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.text.added, { pageIndex, length: textLength(payload.lineList), lineCount: payload.lineList.length });
}

export async function commitOwnTextEdit(
  { submitChange, notifyHostAboutEvent }: CommitTextDeps,
  payload: EditOwnTextPayload,
  pageIndex: number,
) {
  await submitChange(editOwnTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.text.edited, { pageIndex, length: textLength(payload.lineList), origin: "added" });
}
