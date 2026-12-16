import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/analytics/event-catalog";
import { rotateObjectChange, type RotateObjectPayload } from "./rotate-object-change";

interface RotateObjectDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function rotateObject({ commitChange, notifyHostAboutEvent }: RotateObjectDeps, payload: RotateObjectPayload, pageIndex: number) {
  await commitChange(rotateObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.rotated, { pageIndex, rotation: Math.round(payload.rotation) });
}
