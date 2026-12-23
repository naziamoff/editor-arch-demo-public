import type { ChangeKind } from "@editor/document/model/change-kind";
import type { FormFieldFields, PageId } from "@editor/document/model/primitive";

export interface InsertFormFieldPayload {
  pageId: PageId;
  field: FormFieldFields;
}

export const insertFormFieldChange: ChangeKind<InsertFormFieldPayload> = {
  type: "insert-form-field",
  toPrimitiveList: ({ pageId, field }) => [{ kind: "insert-mark-object", pageId, mark: { type: "form-field", ...field } }],
};
