import { mkdir, rename, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

/**
 * Downloads the font catalogue (`packages/engine/writer/src/text-shaping/catalogue.ts`) into
 * `packages/engine/writer/fonts/`, which git ignores: the files weigh 168 MB, CJK most of it.
 * The writer bundles whatever is there as assets and loads a file only when text needs it.
 *
 *   pnpm fonts:fetch               every family
 *   pnpm fonts:fetch arimo tinos   only these families
 */

const FONT_DIR = fileURLToPath(new URL("../packages/engine/writer/fonts/", import.meta.url));
const CATALOGUE = fileURLToPath(new URL("../packages/engine/writer/src/text-shaping/catalogue.ts", import.meta.url));
const PARALLEL = 6;
const WEIGHT_LIST = ["regular", "bold", "italic", "boldItalic"];

async function sizeOf(path) {
  try {
    return (await stat(path)).size;
  } catch {
    return 0;
  }
}

async function fetchFile({ file, upstream, bytes }) {
  const target = `${FONT_DIR}${file}`;

  if ((await sizeOf(target)) > 0) return { file, status: "kept" };

  const response = await fetch(upstream);

  if (!response.ok) throw new Error(`${file}: ${response.status} ${response.statusText} from ${upstream}`);

  const data = new Uint8Array(await response.arrayBuffer());

  // Written under a temporary name first, so an interrupted run never leaves a truncated font behind.
  await writeFile(`${target}.part`, data);
  await rename(`${target}.part`, target);

  // The catalogue quotes `bytes` to the user before a download; say when the real file has drifted from it.
  const drift = Math.abs(data.byteLength - bytes) / bytes;

  return { file, status: drift > 0.05 ? `fetched, ${data.byteLength} bytes, catalogue says ${bytes}` : "fetched" };
}

async function main() {
  const { module } = await runnerImport(CATALOGUE);
  const onlyIdSet = new Set(process.argv.slice(2));
  const unknownIdList = [...onlyIdSet].filter((id) => !module.FONT_ASSETS.some((asset) => asset.id === id));

  if (unknownIdList.length > 0) throw new Error(`Not in the catalogue: ${unknownIdList.join(", ")}`);

  const fileByName = new Map();

  for (const asset of module.FONT_ASSETS) {
    if (onlyIdSet.size > 0 && !onlyIdSet.has(asset.id)) continue;

    for (const weight of WEIGHT_LIST) {
      if (asset[weight] !== undefined) fileByName.set(asset[weight].file, asset[weight]);
    }
  }

  await mkdir(FONT_DIR, { recursive: true });

  const queue = [...fileByName.values()];
  const failureList = [];
  let doneCount = 0;

  const worker = async () => {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      try {
        const { file, status } = await fetchFile(next);

        doneCount += 1;
        console.log(`[${doneCount}/${fileByName.size}] ${file}: ${status}`);
      } catch (error) {
        failureList.push(error instanceof Error ? error.message : String(error));
      }
    }
  };

  await Promise.all(Array.from({ length: PARALLEL }, worker));

  if (failureList.length > 0) {
    console.error(`\n${failureList.length} file(s) failed:\n${failureList.join("\n")}`);
    process.exitCode = 1;
  }
}

await main();
