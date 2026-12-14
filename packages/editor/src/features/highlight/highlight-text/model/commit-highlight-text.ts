import type { CommitChange } from "@/entities/document/model/commit-change";
import { EVENTS, type EventTrack } from "../config/events";
import { highlightTextChange, type HighlightTextPayload } from "./highlight-text-change";

interface CommitHighlightTextDeps {
  commitChange: CommitChange;
  track: EventTrack;
}

export async function commitHighlightText(
  { commitChange, track }: CommitHighlightTextDeps,
  payload: HighlightTextPayload,
  analytics: { pageIndex: number; colorIndex: number },
) {
  await commitChange(highlightTextChange, payload);
  track(EVENTS.highlight.textAdded, { ...analytics, lineCount: payload.rectList.length });
}
