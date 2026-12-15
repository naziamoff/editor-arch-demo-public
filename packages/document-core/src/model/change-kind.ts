import type { DocumentPrimitive } from "./primitive";

export interface ChangeKind<TPayload> {
  type: string;
  toPrimitiveList(payload: TPayload): DocumentPrimitive[];
}
