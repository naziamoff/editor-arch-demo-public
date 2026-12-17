// Writes `locales/en.d.json.ts`: the editor's source texts as literal types, which TypeScript reads in place of
// `en.json` itself. An imported JSON types every text as `string`; with the texts spelled out, use-intl reads the
// `{name}` arguments of each one, and a call that misses one does not compile.
//
// `node scripts/generate-messages-types.mjs` writes the file; `--check` fails when it is out of date (CI). The dev
// server rewrites it on every change of `en.json` (`vite.config.ts`).
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const LOCALES_DIR = new URL("../packages/editor/src/shared/i18n/locales/", import.meta.url);
const SOURCE_URL = new URL("en.json", LOCALES_DIR);
const TYPES_URL = new URL("en.d.json.ts", LOCALES_DIR);
const INDENT = "  ";

export const MESSAGES_SOURCE_PATH = fileURLToPath(SOURCE_URL);

function typeOf(node, depth) {
  if (typeof node === "string") return JSON.stringify(node);

  const pad = INDENT.repeat(depth + 1);
  const lineList = Object.entries(node).map(([key, value]) => `${pad}${JSON.stringify(key)}: ${typeOf(value, depth + 1)};`);

  return `{\n${lineList.join("\n")}\n${INDENT.repeat(depth)}}`;
}

async function readTypes() {
  return readFile(TYPES_URL, "utf8").catch(() => null);
}

async function buildTypes() {
  const messages = JSON.parse(await readFile(SOURCE_URL, "utf8"));

  return [
    "// Generated from en.json by scripts/generate-messages-types.mjs: do not edit, run `pnpm i18n:types`.",
    `declare const messages: ${typeOf(messages, 0)};`,
    "",
    "export default messages;",
    "",
  ].join("\n");
}

/** Writes the file when it differs from `en.json`; says whether it did. */
export async function writeMessagesTypes() {
  const content = await buildTypes();

  if ((await readTypes()) === content) return false;

  await writeFile(TYPES_URL, content);

  return true;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--check")) {
    if ((await readTypes()) !== (await buildTypes())) {
      console.error(`${fileURLToPath(TYPES_URL)} is out of date with en.json: run \`pnpm i18n:types\`.`);
      process.exit(1);
    }
  } else {
    await writeMessagesTypes();
  }
}
