import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

/** The text of a page, the first unless told otherwise, as pdf.js reads it back, through each font's ToUnicode: what the reader will see. */
export async function extractText(bytes: Uint8Array, pageNumber = 1): Promise<string> {
  const document = await getDocument({ data: bytes.slice(), useSystemFonts: false, isEvalSupported: false }).promise;

  try {
    const content = await (await document.getPage(pageNumber)).getTextContent();

    return content.items.map((item) => ("str" in item ? item.str : "")).join("|");
  } finally {
    await document.destroy();
  }
}
