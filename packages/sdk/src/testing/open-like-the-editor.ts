import { afterEach } from "vitest";
import { createDocumentSession, type DocumentSession } from "@editor/document/model/document-session";
import type { PdfjsReader } from "@editor/engine-pdfjs/create-pdfjs-reader";
import { createPdfjsReaderInNode } from "@editor/engine-pdfjs/testing/create-pdfjs-reader-in-node";
import { openPdflibWriter } from "@editor/engine-pdflib/create-pdflib-writer";
import { decryptWithPassword, mayBeLocked } from "@editor/engine-pdflib/pdf-encryption/decrypt-pdf";

const openReaderList: PdfjsReader[] = [];

afterEach(() => {
  for (const reader of openReaderList.splice(0)) reader.close();
});

export async function openReader(bytes: Uint8Array): Promise<PdfjsReader> {
  const reader = await createPdfjsReaderInNode(bytes);

  openReaderList.push(reader);

  return reader;
}

export async function openLikeTheEditor(bytes: Uint8Array, password?: string): Promise<{ session: DocumentSession; reader: PdfjsReader }> {
  const unlocked = mayBeLocked(bytes) ? await decryptWithPassword(bytes, password ?? "") : bytes;
  const reader = await openReader(unlocked);
  const source = await reader.readPdfSource();
  const writer = await openPdflibWriter({ bytes: source.rawBytes, source });
  const session = createDocumentSession({
    writer,
    source,
    ...(password === undefined ? {} : { openedWithPassword: password }),
    onBytesChange: (nextBytes) => reader.refresh(nextBytes),
  });

  return { session, reader };
}
