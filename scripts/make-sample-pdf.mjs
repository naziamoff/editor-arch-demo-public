import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const outputPath = fileURLToPath(new URL("../apps/host/public/sample.pdf", import.meta.url));

async function main() {
  const pdfDocument = await PDFDocument.create();
  const font = await pdfDocument.embedFont(StandardFonts.Helvetica);

  for (let pageIndex = 0; pageIndex < 3; pageIndex += 1) {
    const page = pdfDocument.addPage([420, 594]);
    const title = `Sample page ${pageIndex + 1}`;

    page.drawText(title, { x: 40, y: 540, size: 20, font, color: rgb(0.1, 0.1, 0.1) });
    page.drawText("This is a real PDF, rendered by pdfjs.", {
      x: 40,
      y: 500,
      size: 12,
      font,
      color: rgb(0.3, 0.3, 0.3),
    });
    page.drawRectangle({ x: 40, y: 440, width: 340, height: 40, color: rgb(0.9, 0.95, 1) });
    page.drawText("Add text, highlight and undo over this background.", {
      x: 52,
      y: 452,
      size: 11,
      font,
      color: rgb(0.1, 0.2, 0.4),
    });
  }

  const bytes = await pdfDocument.save();

  await writeFile(outputPath, bytes);
  console.log(`wrote ${outputPath} (${bytes.length} bytes)`);
}

main();
