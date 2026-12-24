import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId } from "@editor/document/model/primitive";

export interface DeletePagesPayload {
  pageIdList: readonly PageId[];
}

/** One step for all the pages, so one undo brings them all back in their places. */
export const deletePagesChange: ChangeKind<DeletePagesPayload> = {
  type: "delete-pages",
  toPrimitiveList: ({ pageIdList }) => pageIdList.map((pageId) => ({ kind: "remove-page", pageId })),
};
