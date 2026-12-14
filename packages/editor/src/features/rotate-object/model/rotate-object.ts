import type { CommitChange } from "@/entities/document/model/commit-change";
import { EVENTS, type EventTrack } from "../config/events";
import { rotateObjectChange, type RotateObjectPayload } from "./rotate-object-change";

interface RotateObjectDeps {
  commitChange: CommitChange;
  track: EventTrack;
}

export async function rotateObject({ commitChange, track }: RotateObjectDeps, payload: RotateObjectPayload, pageIndex: number) {
  await commitChange(rotateObjectChange, payload);
  track(EVENTS.object.rotated, { pageIndex, rotation: Math.round(payload.rotation) });
}
