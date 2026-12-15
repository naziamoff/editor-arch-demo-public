import type { DocumentWriter } from "@editor/engine-contract/document-writer";
import type { PdfSource } from "@editor/engine-contract/pdf-source";
import type { LoadFont } from "../fonts/font-book";
import { openWorkerWriter } from "../worker/open-worker-writer";
import { serveWriter } from "../worker/serve-writer";
import type { WriterEndpoint } from "../worker/writer-protocol";

/**
 * The worker writer as the browser runs it, both ends in one process: `serveWriter` on one port of a
 * `MessageChannel`, `openWorkerWriter` on the other. Messages are structured-cloned and bytes transferred, as
 * between threads; closing the writer closes the channel.
 */
export function openWriterOverChannel(options: { bytes: Uint8Array; source: PdfSource; loadFont?: LoadFont }): Promise<DocumentWriter> {
  const { port1, port2 } = new MessageChannel();

  serveWriter(port2 as unknown as WriterEndpoint, { loadFont: options.loadFont });
  port2.start();
  port1.start();

  return openWorkerWriter({
    worker: {
      postMessage: (message, transfer) => port1.postMessage(message, transfer),
      addEventListener: (type: string, listener: (event: MessageEvent) => void) => port1.addEventListener(type, listener as EventListener),
      terminate: () => {
        port1.close();
        port2.close();
      },
    },
    bytes: options.bytes,
    source: options.source,
  });
}
