import type { CommitChange } from "@/entities/document/model/commit-change";
import { EVENTS, type EventTrack } from "../config/events";
import { editTextChange, type EditTextPayload } from "./edit-text-change";

interface CommitEditDeps {
  commitChange: CommitChange;
  track: EventTrack;
}

export async function commitTextEdit({ commitChange, track }: CommitEditDeps, payload: EditTextPayload, pageIndex: number) {
  await commitChange(editTextChange, payload);
  track(EVENTS.text.edited, { pageIndex, length: payload.text.length, origin: "file" });
}
