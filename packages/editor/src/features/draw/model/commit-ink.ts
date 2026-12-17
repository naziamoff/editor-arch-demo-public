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

interface CommitInkDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitInk(
  { submitChange, notifyHostAboutEvent }: CommitInkDeps,
  payload: InsertInkPayload,
  pageIndex: number,
) {
  await submitChange(insertInkChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.drawing.added, { pageIndex, brush: payload.ink.brush });
}

export async function eraseInk(
  { submitChange, notifyHostAboutEvent }: CommitInkDeps,
  target: InkTarget,
  pageIndex: number,
) {
  await submitChange(eraseInkChange, target);
  notifyHostAboutEvent(EDITOR_EVENTS.drawing.erased, { pageIndex });
}

export async function restyleInk({ submitChange, notifyHostAboutEvent }: CommitInkDeps, payload: RestyleInkPayload) {
  await submitChange(restyleInkChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof InkPatch)[]) {
    notifyHostAboutEvent(EDITOR_EVENTS.drawing.restyled, { property });
  }
}
