import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { addTextChange, type AddTextPayload } from "./add-text-change";
import { editOwnTextChange, type EditOwnTextPayload } from "./edit-own-text-change";

interface CommitTextDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

function textLength(lineList: string[]): number {
  return lineList.join(" ").length;
}

/** Adds the text; the event goes out only once the core accepted the change. */
export async function commitNewText<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitTextDeps<TDone>,
  payload: AddTextPayload,
  pageIndex: number,
): Promise<TDone> {
  const done = await submitChange(addTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.text.added, { pageIndex, length: textLength(payload.lineList), lineCount: payload.lineList.length });

  return done;
}

export async function commitOwnTextEdit<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitTextDeps<TDone>,
  payload: EditOwnTextPayload,
  pageIndex: number,
): Promise<TDone> {
  const done = await submitChange(editOwnTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.text.edited, { pageIndex, length: textLength(payload.lineList), origin: "added" });

  return done;
}
