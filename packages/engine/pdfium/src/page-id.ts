import type { PageId } from "@editor/engine-contract/page";
import { EngineError } from "./engine-error";

/** Page ids are `page-1`, `page-2`…, as every reader names them in `PdfSource`. */
export function pageIndexForId(pageId: PageId): number {
  const match = /^page-(\d+)$/.exec(pageId);

  if (match === null || match[1] === undefined) {
    throw new EngineError("page-not-found", { message: `invalid pageId: ${pageId}` });
  }

  return Number.parseInt(match[1], 10) - 1;
}
