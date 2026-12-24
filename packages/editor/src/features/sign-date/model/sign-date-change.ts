import type { ChangeKind } from "@editor/document/model/change-kind";
import type { PageId, Point } from "@editor/document/model/primitive";

export interface InsertDatePayload {
  pageId: PageId;
  /** Top-left corner of the text. */
  position: Point;
  text: string;
  fontSize: number;
  /** Degrees clockwise about `position`: on a turned page, what makes the date read upright as the page is shown. */
  rotation?: number;
}

/** The date is plain text on the page: one text object, one undo step. */
export const insertDateChange: ChangeKind<InsertDatePayload> = {
  type: "insert-date",
  toPrimitiveList: ({ pageId, position, text, fontSize, rotation = 0 }) => [
    { kind: "insert-text-object", pageId, position, text, fontSize, ...(rotation === 0 ? {} : { rotation }) },
  ],
};
