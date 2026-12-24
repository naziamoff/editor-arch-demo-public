import type { PageId } from "@editor/document/model/primitive";
import type { CommitChange } from "@/entities/document/model/commit-change";
import { EDITOR_EVENTS, type NotifyHostAboutEvent } from "@/shared/events/event-catalog";
import { deletePagesChange } from "./delete-pages-change";

interface DeletePagesDeps {
  commitChange: CommitChange;
  notifyHostAboutEvent: NotifyHostAboutEvent;
}

/** Whether the pages can go: a document keeps at least one page, so not all of them. */
export function canDeletePages(pageIdList: readonly PageId[], documentPageCount: number): boolean {
  return pageIdList.length > 0 && pageIdList.length < documentPageCount;
}

export async function deletePages({ commitChange, notifyHostAboutEvent }: DeletePagesDeps, pageIdList: readonly PageId[]) {
  await commitChange(deletePagesChange, { pageIdList });
  notifyHostAboutEvent(EDITOR_EVENTS.pages.deleted, { pageCount: pageIdList.length });
}
