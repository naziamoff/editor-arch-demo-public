import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { rotateObjectChange, type RotateObjectPayload } from "./rotate-object-change";

interface RotateObjectDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function rotateObject<TDone>(
  { submitChange, notifyHostAboutEvent }: RotateObjectDeps<TDone>,
  payload: RotateObjectPayload,
  pageIndex: number,
): Promise<TDone> {
  const done = await submitChange(rotateObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.rotated, { pageIndex, rotation: Math.round(payload.rotation) });

  return done;
}
