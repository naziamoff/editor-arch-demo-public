import type { FontFile } from "../text-shaping";
import type { LoadFont } from "./font-book";

/**
 * How long a font may take to download, body included. Document operations run one at a time, so a font that
 * never arrives would hold up all editing; past this the load fails and the writer reports `font-unavailable`.
 */
export const FONT_LOAD_TIMEOUT_MS = 15_000;

/**
 * The catalogue files `pnpm fonts:fetch` put next to the writer, as asset URLs. The bundler emits each as its
 * own file and this module holds only their addresses, so a font is downloaded only when text needs it.
 */
const urlLoaderByPath = import.meta.glob<string>("../../fonts/*.ttf", { query: "?url", import: "default" });

/** The bytes at `url`, or an error naming `fileName` if they do not arrive within `timeoutMs`. */
export async function fetchFontBytes(url: string, fileName: string, timeoutMs = FONT_LOAD_TIMEOUT_MS): Promise<Uint8Array> {
  const signal = AbortSignal.timeout(timeoutMs);

  try {
    const response = await fetch(url, { signal });

    if (!response.ok) throw new Error(`${fileName}: ${response.status} ${response.statusText}`);

    return new Uint8Array(await response.arrayBuffer());
  } catch (cause) {
    if (signal.aborted) throw new Error(`${fileName} did not load within ${timeoutMs} ms`, { cause });
    throw cause;
  }
}

export const loadBundledFont: LoadFont = async (file: FontFile) => {
  const loadUrl = urlLoaderByPath[`../../fonts/${file.file}`];

  if (loadUrl === undefined) throw new Error(`${file.file} is not bundled: run pnpm fonts:fetch`);

  return fetchFontBytes(await loadUrl(), file.file);
};
