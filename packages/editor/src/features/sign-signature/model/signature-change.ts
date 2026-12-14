import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId, SignatureFields } from "@editor/document/model/primitive";

export interface InsertSignaturePayload {
  pageId: PageId;
  signature: SignatureFields;
}

/** One signature mark: one undo step. Moving and deleting it are the generic `move-object` and `remove-object`. */
export const insertSignatureChange: ChangeKind<InsertSignaturePayload> = {
  type: "insert-signature",
  toPrimitiveList: ({ pageId, signature }) => [{ kind: "insert-mark-object", pageId, mark: { type: "signature", ...signature } }],
};
