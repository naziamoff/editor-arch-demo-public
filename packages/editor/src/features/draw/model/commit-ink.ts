import type { InkPatch } from "@editor/document/model/primitive";
import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import {
  eraseInkChange,
  insertInkChange,
  restyleInkChange,
  type InkTarget,
  type InsertInkPayload,
  type RestyleInkPayload,
} from "./ink-changes";

interface CommitInkDeps<TDone> {
  submitChange: SubmitChange<TDone>;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitInk<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitInkDeps<TDone>,
  payload: InsertInkPayload,
  pageIndex: number,
): Promise<TDone> {
  const done = await submitChange(insertInkChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.drawing.added, { pageIndex, brush: payload.ink.brush });

  return done;
}

export async function eraseInk<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitInkDeps<TDone>,
  target: InkTarget,
  pageIndex: number,
): Promise<TDone> {
  const done = await submitChange(eraseInkChange, target);
  notifyHostAboutEvent(EDITOR_EVENTS.drawing.erased, { pageIndex });

  return done;
}

export async function restyleInk<TDone>(
  { submitChange, notifyHostAboutEvent }: CommitInkDeps<TDone>,
  payload: RestyleInkPayload,
): Promise<TDone> {
  const done = await submitChange(restyleInkChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof InkPatch)[]) {
    notifyHostAboutEvent(EDITOR_EVENTS.drawing.restyled, { property });
  }

  return done;
}
