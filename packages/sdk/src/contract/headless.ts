import type { PageRange } from "@editor/document/operations/split";

export interface HeadlessExecutor {
  split(file: File, pageRangeList: PageRange[]): Promise<File[]>;
  merge(fileList: File[]): Promise<File>;
}
