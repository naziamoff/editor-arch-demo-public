import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type Track } from "@/shared/analytics/event-catalog";
import type { DateFormat } from "../config/date-format";
import { insertDateChange, type InsertDatePayload } from "./sign-date-change";

interface CommitDateDeps {
  commitChange: CommitChange;
  track: Track;
}

/** Puts the date on the page; the event goes out only once the core accepted it, and carries the format, not the date. */
export async function commitDate(
  { commitChange, track }: CommitDateDeps,
  payload: InsertDatePayload,
  analytics: { pageIndex: number; format: DateFormat },
) {
  await commitChange(insertDateChange, payload);
  track(EDITOR_EVENTS.signDate.committed, analytics);
}
