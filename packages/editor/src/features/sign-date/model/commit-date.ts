import type { SubmitChange } from "@/entities/document/model/submit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import type { DateFormat } from "../config/date-format";
import { insertDateChange, type InsertDatePayload } from "./sign-date-change";

interface CommitDateDeps {
  submitChange: SubmitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** Puts the date on the page; the event goes out only once the core accepted it, and carries the format, not the date. */
export async function commitDate(
  { submitChange, notifyHostAboutEvent }: CommitDateDeps,
  payload: InsertDatePayload,
  eventFields: { pageIndex: number; format: DateFormat },
) {
  await submitChange(insertDateChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.signDate.committed, eventFields);
}
