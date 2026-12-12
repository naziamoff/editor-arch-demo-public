import type { FontFile } from "../text-shaping";
import type { LoadFont } from "./font-book";

/**
 * The catalogue files `pnpm fonts:fetch` put next to the writer, as asset URLs. The bundler emits each as its
 * own file and this module holds only their addresses, so a font is downloaded only when text needs it.
 */
const urlLoaderByPath = import.meta.glob<string>("../../fonts/*.ttf", { query: "?url", import: "default" });

export const loadBundledFont: LoadFont = async (file: FontFile) => {
  const loadUrl = urlLoaderByPath[`../../fonts/${file.file}`];

  if (loadUrl === undefined) throw new Error(`${file.file} is not bundled: run pnpm fonts:fetch`);

  const response = await fetch(await loadUrl());

  if (!response.ok) throw new Error(`${file.file}: ${response.status} ${response.statusText}`);

  return new Uint8Array(await response.arrayBuffer());
};
