import { loadBundledFont } from "../fonts/load-bundled-font";
import { serveWriter } from "./serve-writer";
import type { WriterEndpoint } from "./writer-protocol";

/** The writer worker's entry: the sdk starts it, and `openWorkerWriter` talks to it. */
serveWriter(self as unknown as WriterEndpoint, { loadFont: loadBundledFont });
