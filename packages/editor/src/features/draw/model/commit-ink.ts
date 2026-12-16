import type { InkPatch } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/analytics/event-catalog";
import {
  eraseInkChange,
  insertInkChange,
  restyleInkChange,
  type InkTarget,
  type InsertInkPayload,
  type RestyleInkPayload,
} from "./ink-changes";

interface CommitInkDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

export async function commitInk(
  { commitChange, notifyHostAboutEvent }: CommitInkDeps,
  payload: InsertInkPayload,
  pageIndex: number,
) {
  await commitChange(insertInkChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.drawing.added, { pageIndex, brush: payload.ink.brush });
}

export async function eraseInk(
  { commitChange, notifyHostAboutEvent }: CommitInkDeps,
  target: InkTarget,
  pageIndex: number,
) {
  await commitChange(eraseInkChange, target);
  notifyHostAboutEvent(EDITOR_EVENTS.drawing.erased, { pageIndex });
}

export async function restyleInk({ commitChange, notifyHostAboutEvent }: CommitInkDeps, payload: RestyleInkPayload) {
  await commitChange(restyleInkChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof InkPatch)[]) {
    notifyHostAboutEvent(EDITOR_EVENTS.drawing.restyled, { property });
  }
}
