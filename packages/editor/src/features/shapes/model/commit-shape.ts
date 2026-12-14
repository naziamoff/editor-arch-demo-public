import type { ShapePatch } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import { EVENTS, type EventTrack } from "../config/events";
import { insertShapeChange, restyleShapeChange, type InsertShapePayload, type RestyleShapePayload } from "./shape-changes";

interface CommitShapeDeps {
  commitChange: CommitChange;
  track: EventTrack;
}

export async function commitShape(
  { commitChange, track }: CommitShapeDeps,
  payload: InsertShapePayload,
  analytics: { pageIndex: number; isClick: boolean },
) {
  await commitChange(insertShapeChange, payload);
  track(EVENTS.shape.added, { ...analytics, shapeKind: payload.shape.shapeKind });
}

/** One control of the bar changes one property: one undo step, one event. */
export async function restyleShape({ commitChange, track }: CommitShapeDeps, payload: RestyleShapePayload) {
  await commitChange(restyleShapeChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof ShapePatch)[]) {
    track(EVENTS.shape.restyled, { property });
  }
}
