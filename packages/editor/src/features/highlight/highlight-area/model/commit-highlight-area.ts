import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { highlightAreaChange, type HighlightAreaPayload } from "./highlight-area-change";

interface CommitHighlightAreaDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** `colorIndex` is the colour's place in the highlighter palette: the event never carries the colour itself. */
export async function commitHighlightArea(
  { submitChange, notifyHostAboutEvent }: CommitHighlightAreaDeps,
  payload: HighlightAreaPayload,
  eventFields: { pageIndex: number; colorIndex: number },
) {
  await submitChange(highlightAreaChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.highlight.areaAdded, eventFields);
}
