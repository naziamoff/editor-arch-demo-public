import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { GlobalWorkerOptions } from "pdfjs-dist";
import { createPdfjsReader, type PdfjsReader } from "../create-pdfjs-reader";

const WORKER_FILE_URL = pathToFileURL(createRequire(import.meta.url).resolve("pdfjs-dist/build/pdf.worker.min.mjs")).href;

/**
 * The editor's reader, opened under Node. The worker URL the reader sets is one Vite serves in the browser and points
 * nowhere here, so this points pdf.js at the worker file itself first. Tests then open PDFs with the very reader the
 * editor uses.
 */
export function createPdfjsReaderInNode(bytes: Uint8Array): Promise<PdfjsReader> {
  GlobalWorkerOptions.workerSrc = WORKER_FILE_URL;

  return createPdfjsReader(bytes);
}
