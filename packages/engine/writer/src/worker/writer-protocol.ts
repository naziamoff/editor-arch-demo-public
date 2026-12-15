import type { PageText, PaintByPageId } from "@editor/engine-contract/document-writer";
import type { EngineFailure } from "@editor/engine-contract/engine-failure";
import type { ObjectBounds, PageId } from "@editor/engine-contract/page";
import type { PdfSourcePage } from "@editor/engine-contract/pdf-source";

/**
 * What the main thread and the writer worker say to each other. Every request gets one response with its id; the
 * worker answers them in the order they came. Bytes cross as transferred copies, never shared.
 */

export type WriterRequest =
  | { id: number; kind: "open"; bytes: Uint8Array; pageList: PdfSourcePage[] }
  | { id: number; kind: "render"; pageId: PageId; textList: PageText[] }
  | { id: number; kind: "measure"; pageId: PageId; text: PageText }
  | { id: number; kind: "save"; paint: PaintByPageId };

export interface WriterResultByKind {
  open: Record<string, never>;
  /** The file after the rebuild, which `getBytes` returns from then on, and the box of each text as it was set. */
  render: { bytes: Uint8Array; boundsList: ObjectBounds[] };
  measure: { bounds: ObjectBounds };
  save: { bytes: Uint8Array };
}

export type WriterResponse =
  | { id: number; ok: true; result: WriterResultByKind[keyof WriterResultByKind] }
  | { id: number; ok: false; message: string; failure: EngineFailure | null };

/** The side of a `Worker`, a worker's global scope or a `MessagePort` that the protocol uses. */
export interface WriterEndpoint {
  postMessage(message: unknown, transfer: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
}
