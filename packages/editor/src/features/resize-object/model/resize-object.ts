import type { CommitChange } from "@/entities/document/model/commit-change";
import { EVENTS, type EventTrack } from "../config/events";
import { resizeObjectChange, type ResizeObjectPayload } from "./resize-object-change";

interface ResizeObjectDeps {
  commitChange: CommitChange;
  track: EventTrack;
}

export async function resizeObject({ commitChange, track }: ResizeObjectDeps, payload: ResizeObjectPayload, pageIndex: number) {
  await commitChange(resizeObjectChange, payload);
  track(EVENTS.object.resized, { pageIndex });
}
