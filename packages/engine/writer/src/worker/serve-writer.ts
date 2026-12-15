import type { DocumentWriter } from "@editor/engine-contract/document-writer";
import type { EngineFailure } from "@editor/engine-contract/engine-failure";
import { openPdflibWriter } from "../create-pdflib-writer";
import type { LoadFont } from "../fonts/font-book";
import type { WriterEndpoint, WriterRequest, WriterResponse, WriterResultByKind } from "./writer-protocol";

export interface ServeWriterOptions {
  loadFont?: LoadFont;
}

function failureOf(cause: unknown): EngineFailure | null {
  if (typeof cause !== "object" || cause === null || !("failure" in cause)) return null;

  return (cause.failure as EngineFailure | undefined) ?? null;
}

type Handled = { result: WriterResultByKind[keyof WriterResultByKind]; transfer: Transferable[] };

/**
 * The worker side: opens the pdf-lib writer on the first request and runs each request after the one before, so the
 * writer sees the same sequence of calls as it would on the main thread. Bytes that leave are copies: the writer
 * keeps its own for the next save.
 */
export function serveWriter(endpoint: WriterEndpoint, { loadFont }: ServeWriterOptions): void {
  let writer: DocumentWriter | undefined;
  let queue = Promise.resolve();

  const openedWriter = (): DocumentWriter => {
    if (writer === undefined) throw new Error("writer worker: a request came before open");

    return writer;
  };

  const handle = async (request: WriterRequest): Promise<Handled> => {
    switch (request.kind) {
      case "open": {
        writer = await openPdflibWriter({
          bytes: request.bytes,
          source: { rawBytes: request.bytes, pageList: request.pageList },
          loadFont,
        });

        return { result: {}, transfer: [] };
      }
      case "render": {
        const current = openedWriter();
        const boundsList = await current.renderPageText(request.pageId, request.textList);
        const bytes = current.getBytes().slice();

        return { result: { bytes, boundsList }, transfer: [bytes.buffer] };
      }
      case "measure": {
        return { result: { bounds: await openedWriter().measureText(request.pageId, request.text) }, transfer: [] };
      }
      case "save": {
        const bytes = await openedWriter().save(request.paint);

        return { result: { bytes }, transfer: [bytes.buffer] };
      }
    }
  };

  endpoint.addEventListener("message", (event) => {
    const request = event.data as WriterRequest;

    queue = queue.then(async () => {
      let response: WriterResponse;
      let transfer: Transferable[] = [];

      try {
        const handled = await handle(request);

        response = { id: request.id, ok: true, result: handled.result };
        transfer = handled.transfer;
      } catch (cause) {
        response = { id: request.id, ok: false, message: cause instanceof Error ? cause.message : String(cause), failure: failureOf(cause) };
      }

      endpoint.postMessage(response, transfer);
    });
  });
}
