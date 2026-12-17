// Writes `locales/en.d.json.ts`: the editor's source texts as literal types, which TypeScript reads in place of
// `en.json` itself. An imported JSON types every text as `string`; with the texts spelled out, use-intl reads the
// `{name}` arguments of each one, and a call that misses one does not compile.
//
// `node scripts/generate-messages-types.mjs` writes the file; `--check` fails when it is out of date (CI).
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const LOCALES_DIR = new URL("../packages/editor/src/shared/i18n/locales/", import.meta.url);
const SOURCE_URL = new URL("en.json", LOCALES_DIR);
const TYPES_URL = new URL("en.d.json.ts", LOCALES_DIR);
const INDENT = "  ";

function typeOf(node, depth) {
  if (typeof node === "string") return JSON.stringify(node);

  const pad = INDENT.repeat(depth + 1);
  const lineList = Object.entries(node).map(([key, value]) => `${pad}${JSON.stringify(key)}: ${typeOf(value, depth + 1)};`);

  return `{\n${lineList.join("\n")}\n${INDENT.repeat(depth)}}`;
}

const messages = JSON.parse(await readFile(SOURCE_URL, "utf8"));
const content = [
  "// Generated from en.json by scripts/generate-messages-types.mjs: do not edit, run `pnpm i18n:types`.",
  `declare const messages: ${typeOf(messages, 0)};`,
  "",
  "export default messages;",
  "",
].join("\n");

if (process.argv.includes("--check")) {
  const current = await readFile(TYPES_URL, "utf8").catch(() => null);

  if (current !== content) {
    console.error(`${fileURLToPath(TYPES_URL)} is out of date with en.json: run \`pnpm i18n:types\`.`);
    process.exit(1);
  }
} else {
  await writeFile(TYPES_URL, content);
}
