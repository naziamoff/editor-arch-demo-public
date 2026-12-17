import fontkit from "@pdf-lib/fontkit";
import { PDFDocument } from "pdf-lib";
import { loadFontFromDisk } from "./load-font-from-disk";

/**
 * A one-page PDF with `text` in an embedded subset of a catalogue face (`pnpm fonts:fetch`): the face has only the
 * letters of `text`, as most producers embed it.
 */
export async function pdfInSubsetFont(text: string, file = "arimo-italic.ttf"): Promise<Uint8Array> {
  const document = await PDFDocument.create();

  document.registerFontkit(fontkit);

  const font = await document.embedFont(await loadFontFromDisk({ file, upstream: "", bytes: 0 }), { subset: true });

  document.addPage([400, 400]).drawText(text, { x: 40, y: 340, size: 12, font });

  return document.save();
}
