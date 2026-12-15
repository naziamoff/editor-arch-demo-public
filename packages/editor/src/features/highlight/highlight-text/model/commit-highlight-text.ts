import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { highlightTextChange, type HighlightTextPayload } from "./highlight-text-change";

interface CommitHighlightTextDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitHighlightText(
  { commitChange, notifyHostAboutEvent }: CommitHighlightTextDeps,
  payload: HighlightTextPayload,
  eventFields: { pageIndex: number; colorIndex: number },
) {
  await commitChange(highlightTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.highlight.textAdded, { ...eventFields, lineCount: payload.rectList.length });
}
