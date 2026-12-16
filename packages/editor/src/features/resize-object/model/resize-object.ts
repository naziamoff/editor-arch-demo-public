import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/analytics/event-catalog";
import { resizeObjectChange, type ResizeObjectPayload } from "./resize-object-change";

interface ResizeObjectDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function resizeObject({ commitChange, notifyHostAboutEvent }: ResizeObjectDeps, payload: ResizeObjectPayload, pageIndex: number) {
  await commitChange(resizeObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.resized, { pageIndex });
}
