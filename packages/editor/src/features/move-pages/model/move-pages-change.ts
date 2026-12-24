import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId } from "@editor/document/model/primitive";

export interface MovePagesPayload {
  /** Every page of the document in its new order. */
  pageIdList: readonly PageId[];
}

/** One step, however many pages moved, so one undo puts them all back. */
export const movePagesChange: ChangeKind<MovePagesPayload> = {
  type: "move-pages",
  toPrimitiveList: ({ pageIdList }) => [{ kind: "order-pages", pageIdList }],
};
