import {
  PDFArray,
  PDFName,
  PDFRawStream,
  PDFStream,
  decodePDFRawStream,
  type PDFPage,
} from "pdf-lib";

const NEWLINE_CODE = 0x0a;

function decodeStream(stream: PDFStream): Uint8Array {
  if (stream instanceof PDFRawStream) {
    try {
      return decodePDFRawStream(stream).decode();
    } catch {
      return stream.asUint8Array();
    }
  }

  return stream.getContents();
}

export function readPageContent(page: PDFPage): Uint8Array {
  const contents = page.node.Contents();

  if (!contents) return new Uint8Array(0);

  const streams: Uint8Array[] = [];

  if (contents instanceof PDFArray) {
    for (let i = 0; i < contents.size(); i++) {
      const entry = contents.lookup(i);

      if (entry instanceof PDFStream) streams.push(decodeStream(entry));
    }
  } else if (contents instanceof PDFStream) {
    streams.push(decodeStream(contents));
  }

  const total = streams.reduce((n, s) => n + s.length + 1, 0);
  const out = new Uint8Array(total);
  let at = 0;

  for (const s of streams) {
    out.set(s, at);
    at += s.length;
    out[at] = NEWLINE_CODE;
    at += 1;
  }

  return out;
}

export function writePageContent(page: PDFPage, bytes: Uint8Array): void {
  const stream = page.doc.context.flateStream(bytes);

  page.node.set(PDFName.of("Contents"), page.doc.context.register(stream));
}
