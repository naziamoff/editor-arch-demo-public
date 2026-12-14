import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId, SignatureFields } from "@editor/document/model/primitive";

export interface InitialsPlacement {
  pageId: PageId;
  initials: SignatureFields;
}

export interface InsertInitialsPayload {
  placementList: InitialsPlacement[];
}

/**
 * Initials on one page or on all of them: either way one change, so one undo takes every copy away. Each copy is a
 * `signature` mark of its own, moved and deleted like any other.
 */
export const insertInitialsChange: ChangeKind<InsertInitialsPayload> = {
  type: "insert-initials",
  toPrimitiveList: ({ placementList }) =>
    placementList.map(({ pageId, initials }) => ({ kind: "insert-mark-object", pageId, mark: { type: "signature", ...initials } })),
};
