import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { highlightAreaChange, type HighlightAreaPayload } from "./highlight-area-change";

interface CommitHighlightAreaDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** `colorIndex` is the colour's place in the highlighter palette: the event never carries the colour itself. */
export async function commitHighlightArea(
  { commitChange, notifyHostAboutEvent }: CommitHighlightAreaDeps,
  payload: HighlightAreaPayload,
  eventFields: { pageIndex: number; colorIndex: number },
) {
  await commitChange(highlightAreaChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.highlight.areaAdded, eventFields);
}
