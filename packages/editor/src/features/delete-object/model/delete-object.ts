import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { deleteObjectChange, type DeleteObjectPayload } from "./delete-object-change";

interface DeleteObjectDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function deleteObject({ submitChange, notifyHostAboutEvent }: DeleteObjectDeps, payload: DeleteObjectPayload, pageIndex: number) {
  await submitChange(deleteObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.deleted, { pageIndex });
}
