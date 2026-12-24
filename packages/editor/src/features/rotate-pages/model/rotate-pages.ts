import type { DocumentSnapshot } from "@editor/document/model/document-session";
import type { PageId } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { nextQuarterTurn } from "@/shared/lib/page-turn";
import { rotatePagesChange } from "./rotate-pages-change";

interface RotatePagesDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
  readSnapshot(): DocumentSnapshot;
}

/** Turns each page a quarter turn clockwise from where it stands now, as one step. */
export async function rotatePages({ commitChange, notifyHostAboutEvent, readSnapshot }: RotatePagesDeps, pageIdList: readonly PageId[]) {
  const { pageById } = readSnapshot();
  const pageList = pageIdList.flatMap((pageId) => {
    const page = pageById[pageId];

    return page === undefined ? [] : [{ pageId, turn: nextQuarterTurn(page.turn) }];
  });

  if (pageList.length === 0) return;

  await commitChange(rotatePagesChange, { pageList });
  notifyHostAboutEvent(EDITOR_EVENTS.pages.rotated, { pageCount: pageList.length });
}
