import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
import { rotateObjectChange, type RotateObjectPayload } from "./rotate-object-change";

interface RotateObjectDeps {
  commitChange: CommitChange;
  track: Track;
}

export async function rotateObject({ commitChange, track }: RotateObjectDeps, payload: RotateObjectPayload, pageIndex: number) {
  await commitChange(rotateObjectChange, payload);
  track(EDITOR_EVENTS.object.rotated, { pageIndex, rotation: Math.round(payload.rotation) });
}
