import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { highlightAreaChange, type HighlightAreaPayload } from "./highlight-area-change";

interface CommitHighlightAreaDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** `colorIndex` is the colour's place in the highlighter palette: the event never carries the colour itself. */
export async function commitHighlightArea<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitHighlightAreaDeps<TDone>,
  payload: HighlightAreaPayload,
  eventFields: { pageIndex: number; colorIndex: number },
): Promise<TDone> {
  const done = await submitChange(highlightAreaChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.highlight.areaAdded, eventFields);

  return done;
}
