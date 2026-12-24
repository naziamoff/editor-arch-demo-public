import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { highlightTextChange, type HighlightTextPayload } from "./highlight-text-change";

interface CommitHighlightTextDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitHighlightText<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitHighlightTextDeps<TDone>,
  payload: HighlightTextPayload,
  eventFields: { pageIndex: number; colorIndex: number },
): Promise<TDone> {
  const done = await submitChange(highlightTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.highlight.textAdded, { ...eventFields, lineCount: payload.rectList.length });

  return done;
}
