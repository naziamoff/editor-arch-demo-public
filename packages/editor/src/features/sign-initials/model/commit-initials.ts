import type { SignatureDrawing } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import type { PlacedBox } from "@/entities/signature/model/place-signature";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { insertInitialsChange } from "./initials-change";

/** Initials are placed this tall, in page units (points): smaller than a signature. */
export const INITIALS_HEIGHT = 28;

interface CommitInitialsDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** Puts the saved initials on one page or every page, as one change; the event says which, never what they look like. */
export async function commitInitials(
  { commitChange, notifyHostAboutEvent }: CommitInitialsDeps,
  { placementList, drawing }: { placementList: readonly { pageId: string; box: PlacedBox }[]; drawing: SignatureDrawing },
  eventFields: { pageIndex: number; allPages: boolean },
) {
  await commitChange(insertInitialsChange, {
    placementList: placementList.map(({ pageId, box }) => ({ pageId, initials: { ...box, role: "initials", drawing } })),
  });
  notifyHostAboutEvent(EDITOR_EVENTS.signInitials.committed, eventFields);
}
