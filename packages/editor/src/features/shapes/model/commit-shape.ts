import type { ShapePatch } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { insertShapeChange, restyleShapeChange, type InsertShapePayload, type RestyleShapePayload } from "./shape-changes";

interface CommitShapeDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitShape(
  { commitChange, notifyHostAboutEvent }: CommitShapeDeps,
  payload: InsertShapePayload,
  eventFields: { pageIndex: number; isClick: boolean },
) {
  await commitChange(insertShapeChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.shape.added, { ...eventFields, shapeKind: payload.shape.shapeKind });
}

/** One control of the bar changes one property: one undo step, one event. */
export async function restyleShape({ commitChange, notifyHostAboutEvent }: CommitShapeDeps, payload: RestyleShapePayload) {
  await commitChange(restyleShapeChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof ShapePatch)[]) {
    notifyHostAboutEvent(EDITOR_EVENTS.shape.restyled, { property });
  }
}
