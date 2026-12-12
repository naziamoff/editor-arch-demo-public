import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
import { editTextChange, type EditTextPayload } from "./edit-text-change";

interface CommitEditDeps {
  commitChange: CommitChange;
  track: Track;
}

export async function commitTextEdit({ commitChange, track }: CommitEditDeps, payload: EditTextPayload, pageIndex: number) {
  await commitChange(editTextChange, payload);
  track(EDITOR_EVENTS.text.edited, { pageIndex, length: payload.text.length, origin: "file" });
}
