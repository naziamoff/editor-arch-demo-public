import type { DocumentSnapshot } from "@editor/document/model/document-session";
import type { PageId } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { isSameOrder, orderWithMoved } from "@/shared/lib/page-order";
import { movePagesChange } from "./move-pages-change";

interface MovePagesDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
  readSnapshot(): DocumentSnapshot;
}

/** Puts the pages together before `beforePageId` (at the end when null), as one step; a move that changes nothing is no step. */
export async function movePages(
  { commitChange, notifyHostAboutEvent, readSnapshot }: MovePagesDeps,
  pageIdList: readonly PageId[],
  beforePageId: PageId | null,
) {
  const order = readSnapshot().pageIdList;
  const nextOrder = orderWithMoved(order, pageIdList, beforePageId);

  if (isSameOrder(order, nextOrder)) return;

  await commitChange(movePagesChange, { pageIdList: nextOrder });
  notifyHostAboutEvent(EDITOR_EVENTS.pages.moved, { pageCount: pageIdList.length });
}
