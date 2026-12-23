import type { ChangeKind } from "@editor/document/model/change-kind";
import type { FormFieldFields, PageId } from "@editor/document/model/primitive";

export interface AddDetectedFieldsPayload {
  fieldList: readonly { pageId: PageId; field: FormFieldFields }[];
}

/** The places kept from a search, made fields, as one step. */
export const addDetectedFieldsChange: ChangeKind<AddDetectedFieldsPayload> = {
  type: "add-detected-fields",
  toPrimitiveList: ({ fieldList }) => fieldList.map(({ pageId, field }) => ({ kind: "insert-mark-object", pageId, mark: { type: "form-field", ...field } })),
};
