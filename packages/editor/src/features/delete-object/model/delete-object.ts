import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { deleteObjectChange, type DeleteObjectPayload } from "./delete-object-change";

interface DeleteObjectDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function deleteObject<TDone>(
  { submitChange, notifyHostAboutEvent }: DeleteObjectDeps<TDone>,
  payload: DeleteObjectPayload,
  pageIndex: number,
): Promise<TDone> {
  const done = await submitChange(deleteObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.deleted, { pageIndex });

  return done;
}
