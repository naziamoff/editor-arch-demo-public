import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
import { deleteObjectChange, type DeleteObjectPayload } from "./delete-object-change";

interface DeleteObjectDeps {
  commitChange: CommitChange;
  track: Track;
}

export async function deleteObject({ commitChange, track }: DeleteObjectDeps, payload: DeleteObjectPayload, pageIndex: number) {
  await commitChange(deleteObjectChange, payload);
  track(EDITOR_EVENTS.object.deleted, { pageIndex });
}
