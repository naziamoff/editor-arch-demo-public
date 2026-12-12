import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
import { highlightAreaChange, type HighlightAreaPayload } from "./highlight-area-change";

interface CommitHighlightAreaDeps {
  commitChange: CommitChange;
  track: Track;
}

/** `colorIndex` is the colour's place in the highlighter palette: the event never carries the colour itself. */
export async function commitHighlightArea(
  { commitChange, track }: CommitHighlightAreaDeps,
  payload: HighlightAreaPayload,
  analytics: { pageIndex: number; colorIndex: number },
) {
  await commitChange(highlightAreaChange, payload);
  track(EDITOR_EVENTS.highlight.areaAdded, analytics);
}
