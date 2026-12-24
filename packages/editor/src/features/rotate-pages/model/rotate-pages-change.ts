import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId, PageTurn } from "@editor/document/model/primitive";

export interface RotatePagesPayload {
  /** Each page with the turn it gets. */
  pageList: readonly { pageId: PageId; turn: PageTurn }[];
}

/** One step for all the pages, so one undo turns them all back. */
export const rotatePagesChange: ChangeKind<RotatePagesPayload> = {
  type: "rotate-pages",
  toPrimitiveList: ({ pageList }) => pageList.map(({ pageId, turn }) => ({ kind: "rotate-page", pageId, turn })),
};
