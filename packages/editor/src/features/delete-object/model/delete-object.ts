import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/analytics/event-catalog";
import { deleteObjectChange, type DeleteObjectPayload } from "./delete-object-change";

interface DeleteObjectDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function deleteObject({ commitChange, notifyHostAboutEvent }: DeleteObjectDeps, payload: DeleteObjectPayload, pageIndex: number) {
  await commitChange(deleteObjectChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.object.deleted, { pageIndex });
}
