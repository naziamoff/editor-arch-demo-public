import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId, Point } from "@editor/document/model/primitive";

export interface InsertDatePayload {
  pageId: PageId;
  /** Top-left corner of the text. */
  position: Point;
  text: string;
  fontSize: number;
}

/** The date is plain text on the page: one text object, one undo step. */
export const insertDateChange: ChangeKind<InsertDatePayload> = {
  type: "insert-date",
  toPrimitiveList: ({ pageId, position, text, fontSize }) => [
    { kind: "insert-text-object", pageId, position, text, fontSize },
  ],
};
