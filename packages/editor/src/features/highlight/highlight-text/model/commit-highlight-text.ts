import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { highlightTextChange, type HighlightTextPayload } from "./highlight-text-change";

interface CommitHighlightTextDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitHighlightText(
  { submitChange, notifyHostAboutEvent }: CommitHighlightTextDeps,
  payload: HighlightTextPayload,
  eventFields: { pageIndex: number; colorIndex: number },
) {
  await submitChange(highlightTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.highlight.textAdded, { ...eventFields, lineCount: payload.rectList.length });
}
