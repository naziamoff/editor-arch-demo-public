import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { LoadFont } from "../fonts/font-book";

const FONT_DIR = fileURLToPath(new URL("../../fonts/", import.meta.url));

/** Tests read the fetched catalogue straight from disk; the browser fetches the bundled asset instead. */
export const loadFontFromDisk: LoadFont = async (file) => new Uint8Array(await readFile(`${FONT_DIR}${file.file}`));

/** Whether `pnpm fonts:fetch` has put these files in place, so tests that need them can run. */
export function hasFetchedFonts(...fileList: string[]): boolean {
  return fileList.every((file) => existsSync(`${FONT_DIR}${file}`));
}
