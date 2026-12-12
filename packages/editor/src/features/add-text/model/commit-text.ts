import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
import { addTextChange, type AddTextPayload } from "./add-text-change";
import { editOwnTextChange, type EditOwnTextPayload } from "./edit-own-text-change";

interface CommitTextDeps {
  commitChange: CommitChange;
  track: Track;
}

function textLength(lineList: string[]): number {
  return lineList.join(" ").length;
}

/** Adds the text; the event goes out only once the core accepted the change. */
export async function commitNewText({ commitChange, track }: CommitTextDeps, payload: AddTextPayload, pageIndex: number) {
  await commitChange(addTextChange, payload);
  track(EDITOR_EVENTS.text.added, { pageIndex, length: textLength(payload.lineList), lineCount: payload.lineList.length });
}

export async function commitOwnTextEdit(
  { commitChange, track }: CommitTextDeps,
  payload: EditOwnTextPayload,
  pageIndex: number,
) {
  await commitChange(editOwnTextChange, payload);
  track(EDITOR_EVENTS.text.edited, { pageIndex, length: textLength(payload.lineList), origin: "added" });
}
