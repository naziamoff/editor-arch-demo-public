import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { resizeObjectChange, type ResizeObjectPayload } from "./resize-object-change";

interface ResizeObjectDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function resizeObject<TDone>(
  { submitChange, notifyHostAboutEvent }: ResizeObjectDeps<TDone>,
  payload: ResizeObjectPayload,
  pageIndex: number,
): Promise<TDone> {
  const done = await submitChange(resizeObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.resized, { pageIndex });

  return done;
}
