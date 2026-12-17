import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { rotateObjectChange, type RotateObjectPayload } from "./rotate-object-change";

interface RotateObjectDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function rotateObject({ submitChange, notifyHostAboutEvent }: RotateObjectDeps, payload: RotateObjectPayload, pageIndex: number) {
  await submitChange(rotateObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.rotated, { pageIndex, rotation: Math.round(payload.rotation) });
}
