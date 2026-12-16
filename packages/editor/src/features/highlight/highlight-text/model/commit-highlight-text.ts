import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/analytics/event-catalog";
import { highlightTextChange, type HighlightTextPayload } from "./highlight-text-change";

interface CommitHighlightTextDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitHighlightText(
  { commitChange, notifyHostAboutEvent }: CommitHighlightTextDeps,
  payload: HighlightTextPayload,
  analytics: { pageIndex: number; colorIndex: number },
) {
  await commitChange(highlightTextChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.highlight.textAdded, { ...analytics, lineCount: payload.rectList.length });
}
