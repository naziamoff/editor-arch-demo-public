import type { ShapePatch } from "@editor/document/model/primitive";
import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { insertShapeChange, restyleShapeChange, type InsertShapePayload, type RestyleShapePayload } from "./shape-changes";

interface CommitShapeDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitShape<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitShapeDeps<TDone>,
  payload: InsertShapePayload,
  eventFields: { pageIndex: number; isClick: boolean },
): Promise<TDone> {
  const done = await submitChange(insertShapeChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.shape.added, { ...eventFields, shapeKind: payload.shape.shapeKind });

  return done;
}

/** One control of the bar changes one property: one undo step, one event. */
export async function restyleShape<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitShapeDeps<TDone>,
  payload: RestyleShapePayload,
): Promise<TDone> {
  const done = await submitChange(restyleShapeChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof ShapePatch)[]) {
    notifyHostAboutEvent(EDITOR_EVENTS.shape.restyled, { property });
  }

  return done;
}
