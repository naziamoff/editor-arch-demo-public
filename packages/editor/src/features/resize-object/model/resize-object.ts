import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { resizeObjectChange, type ResizeObjectPayload } from "./resize-object-change";

interface ResizeObjectDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function resizeObject({ submitChange, notifyHostAboutEvent }: ResizeObjectDeps, payload: ResizeObjectPayload, pageIndex: number) {
  await submitChange(resizeObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.resized, { pageIndex });
}
