import type { ShapePatch } from "@editor/document/model/primitive";
import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { insertShapeChange, restyleShapeChange, type InsertShapePayload, type RestyleShapePayload } from "./shape-changes";

interface CommitShapeDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitShape(
  { submitChange, notifyHostAboutEvent }: CommitShapeDeps,
  payload: InsertShapePayload,
  eventFields: { pageIndex: number; isClick: boolean },
) {
  await submitChange(insertShapeChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.shape.added, { ...eventFields, shapeKind: payload.shape.shapeKind });
}

/** One control of the bar changes one property: one undo step, one event. */
export async function restyleShape({ submitChange, notifyHostAboutEvent }: CommitShapeDeps, payload: RestyleShapePayload) {
  await submitChange(restyleShapeChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof ShapePatch)[]) {
    notifyHostAboutEvent(EDITOR_EVENTS.shape.restyled, { property });
  }
}
