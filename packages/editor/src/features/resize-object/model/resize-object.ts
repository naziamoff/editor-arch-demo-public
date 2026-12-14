import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
import { resizeObjectChange, type ResizeObjectPayload } from "./resize-object-change";

interface ResizeObjectDeps {
  commitChange: CommitChange;
  track: Track;
}

export async function resizeObject({ commitChange, track }: ResizeObjectDeps, payload: ResizeObjectPayload, pageIndex: number) {
  await commitChange(resizeObjectChange, payload);
  track(EDITOR_EVENTS.object.resized, { pageIndex });
}
