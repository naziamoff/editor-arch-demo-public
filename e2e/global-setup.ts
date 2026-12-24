import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { openPdflibWriter } from "@editor/engine-pdflib/create-pdflib-writer";
import { LOCKED_PDF_PASSWORD, LOCKED_PDF_PATH, SAMPLE_PDF_PATH } from "./fixture-files";

/** Locks the sample with the editor's own writer. */
export default async function globalSetup(): Promise<void> {
  const writer = await openPdflibWriter({ bytes: new Uint8Array(await readFile(SAMPLE_PDF_PATH)) });
  const locked = await writer.save({}, {}, undefined, LOCKED_PDF_PASSWORD);

  writer.close();
  await mkdir(dirname(LOCKED_PDF_PATH), { recursive: true });
  await writeFile(LOCKED_PDF_PATH, locked);
}
