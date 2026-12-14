import type { CommitChange } from "@/entities/document/model/commit-change";
import { EVENTS, type EventTrack } from "../config/events";
import { deleteObjectChange, type DeleteObjectPayload } from "./delete-object-change";

interface DeleteObjectDeps {
  commitChange: CommitChange;
  track: EventTrack;
}

export async function deleteObject({ commitChange, track }: DeleteObjectDeps, payload: DeleteObjectPayload, pageIndex: number) {
  await commitChange(deleteObjectChange, payload);
  track(EVENTS.object.deleted, { pageIndex });
}
