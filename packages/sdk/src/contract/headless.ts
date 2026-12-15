import type { PageRange } from "@editor/document/operations/split";

/** Each call rejects with an `EditorError`: `code`, `facts` and `chain` say what failed and why. */
export interface HeadlessExecutor {
  split(file: File, pageRangeList: PageRange[]): Promise<File[]>;
  merge(fileList: File[]): Promise<File>;
}
