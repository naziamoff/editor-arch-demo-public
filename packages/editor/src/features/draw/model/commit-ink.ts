import type { InkPatch } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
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
  track: Track;
}

export async function commitInk({ commitChange, track }: CommitInkDeps, payload: InsertInkPayload, pageIndex: number) {
  await commitChange(insertInkChange, payload);
  track(EDITOR_EVENTS.drawing.added, { pageIndex, brush: payload.ink.brush });
}

export async function eraseInk({ commitChange, track }: CommitInkDeps, target: InkTarget, pageIndex: number) {
  await commitChange(eraseInkChange, target);
  track(EDITOR_EVENTS.drawing.erased, { pageIndex });
}

export async function restyleInk({ commitChange, track }: CommitInkDeps, payload: RestyleInkPayload) {
  await commitChange(restyleInkChange, payload);

  for (const property of Object.keys(payload.patch) as (keyof InkPatch)[]) {
    track(EDITOR_EVENTS.drawing.restyled, { property });
  }
}
