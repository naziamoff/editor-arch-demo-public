import type { DocumentWriter, PaintByPageId } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import { EngineError } from "../engine-error";
import type { WriterEndpoint, WriterRequest, WriterResponse, WriterResultByKind } from "./writer-protocol";

/** The main-thread end of a writer worker: the endpoint the protocol talks to, and how to stop it. */
export interface WriterWorker extends WriterEndpoint {
  addEventListener(type: "message", listener: (event: MessageEvent) => void): void;
  addEventListener(type: "error" | "messageerror", listener: (event: Event) => void): void;
  terminate(): void;
}

export interface OpenWorkerWriterOptions {
  worker: WriterWorker;
  bytes: Uint8Array;
  source: PdfSource;
}

type RequestBody = WriterRequest extends infer R ? (R extends WriterRequest ? Omit<R, "id"> : never) : never;

interface Pending {
  resolve(result: unknown): void;
  reject(error: Error): void;
}

function errorOf(response: Extract<WriterResponse, { ok: false }>): Error {
  return response.failure === null ? new Error(response.message) : new EngineError(response.message, response.failure);
}

/**
 * A `DocumentWriter` whose work all runs in a worker (`serveWriter` on the other side): parsing, rebuilding pages,
 * measuring text, saving. This end only forwards calls and keeps the bytes of the last rebuild for `getBytes`, so
 * neither pdf-lib nor fontkit loads on the main thread.
 */
export async function openWorkerWriter({ worker, bytes, source }: OpenWorkerWriterOptions): Promise<DocumentWriter> {
  const pendingById = new Map<number, Pending>();
  let nextId = 1;
  let brokenBy: Error | undefined;
  let currentBytes = bytes;

  const failAll = (error: Error) => {
    brokenBy ??= error;
    for (const pending of pendingById.values()) pending.reject(error);
    pendingById.clear();
  };

  worker.addEventListener("message", (event: MessageEvent) => {
    const response = event.data as WriterResponse;
    const pending = pendingById.get(response.id);

    if (pending === undefined) return;

    pendingById.delete(response.id);

    if (response.ok) pending.resolve(response.result);
    else pending.reject(errorOf(response));
  });
  worker.addEventListener("error", () => {
    failAll(new EngineError("the writer worker failed", { reason: "internal" }));
  });
  worker.addEventListener("messageerror", () => {
    failAll(new EngineError("the writer worker sent a message that could not be read", { reason: "internal" }));
  });

  const call = <K extends RequestBody["kind"]>(
    body: Extract<RequestBody, { kind: K }>,
    transfer: Transferable[] = [],
  ): Promise<WriterResultByKind[K]> => {
    if (brokenBy !== undefined) return Promise.reject(brokenBy);

    const id = nextId++;

    return new Promise((resolve, reject) => {
      pendingById.set(id, { resolve: resolve as (result: unknown) => void, reject });
      worker.postMessage({ ...body, id }, transfer);
    });
  };

  const sentBytes = bytes.slice();

  await call({ kind: "open", bytes: sentBytes, pageList: source.pageList }, [sentBytes.buffer]);

  return {
    getBytes: () => currentBytes,
    renderPageText: async (pageId, textList) => {
      const { bytes: nextBytes, boundsList } = await call({ kind: "render", pageId, textList: [...textList] });

      currentBytes = nextBytes;

      return boundsList;
    },
    measureText: async (pageId, text) => (await call({ kind: "measure", pageId, text })).bounds,
    save: async (paint: PaintByPageId) => (await call({ kind: "save", paint })).bytes,
    close: () => {
      failAll(new EngineError("the writer is closed", { reason: "internal" }));
      worker.terminate();
    },
  };
}
