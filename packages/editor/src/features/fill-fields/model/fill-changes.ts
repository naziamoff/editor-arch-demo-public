import type { ChangeKind } from "@editor/document/model/change-kind";
import type { FormFieldObject, ObjectId, PageId } from "@editor/document/model/primitive";

/** What filling in changes in a field: never its place or its settings. */
export type FieldFill = Partial<Pick<FormFieldObject, "value" | "checked" | "signature">>;

export interface FillPayload {
  fillList: readonly { pageId: PageId; objectId: ObjectId; fill: FieldFill }[];
}

const toPatchList = ({ fillList }: FillPayload) =>
  fillList.map(({ pageId, objectId, fill }) => ({ kind: "patch-mark-object" as const, pageId, objectId, markType: "form-field" as const, patch: fill }));

/**
 * One field filled in: text typed, a date, an option, a tick, a signature. A radio button picked unpicks the others
 * of its group, in the same step.
 */
export const fillFormFieldChange: ChangeKind<FillPayload> = {
  type: "fill-form-field",
  toPrimitiveList: toPatchList,
};

/** Clear all: every field of the form empty again, as one step. */
export const clearFormChange: ChangeKind<FillPayload> = {
  type: "clear-form",
  toPrimitiveList: toPatchList,
};

/** Nothing filled in. */
export const EMPTY_FILL: Required<FieldFill> = { value: "", checked: false, signature: null };
