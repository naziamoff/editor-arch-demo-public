import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { addDetectedFieldsChange, type AddDetectedFieldsPayload } from "./detect-changes";

/** The places kept become fields: one undo step; the host hears how many and on how many pages, never their names. */
export async function addDetectedFields(
  { commitChange, notifyHostAboutEvent }: { commitChange: CommitChange; notifyHostAboutEvent: NotifyHostAboutEvent },
  payload: AddDetectedFieldsPayload,
  eventFields: { foundCount: number },
) {
  if (payload.fieldList.length === 0) return;

  await commitChange(addDetectedFieldsChange, payload);
  notifyHostAboutEvent(EDITOR_EVENTS.detectFields.added, {
    ...eventFields,
    fieldCount: payload.fieldList.length,
    pageCount: new Set(payload.fieldList.map(({ pageId }) => pageId)).size,
  });
}
