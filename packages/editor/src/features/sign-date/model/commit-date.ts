import type { CommitChange } from "@/entities/document/model/commit-change";
import type { DateFormat } from "../config/date-format";
import { EVENTS, type EventTrack } from "../config/events";
import { insertDateChange, type InsertDatePayload } from "./sign-date-change";

interface CommitDateDeps {
  commitChange: CommitChange;
  track: EventTrack;
}

/** Puts the date on the page; the event goes out only once the core accepted it, and carries the format, not the date. */
export async function commitDate(
  { commitChange, track }: CommitDateDeps,
  payload: InsertDatePayload,
  analytics: { pageIndex: number; format: DateFormat },
) {
  await commitChange(insertDateChange, payload);
  track(EVENTS.signDate.committed, analytics);
}
