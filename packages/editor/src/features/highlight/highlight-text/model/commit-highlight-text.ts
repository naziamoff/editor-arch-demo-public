import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
import { highlightTextChange, type HighlightTextPayload } from "./highlight-text-change";

interface CommitHighlightTextDeps {
  commitChange: CommitChange;
  track: Track;
}

export async function commitHighlightText(
  { commitChange, track }: CommitHighlightTextDeps,
  payload: HighlightTextPayload,
  analytics: { pageIndex: number; colorIndex: number },
) {
  await commitChange(highlightTextChange, payload);
  track(EDITOR_EVENTS.highlight.textAdded, { ...analytics, lineCount: payload.rectList.length });
}
