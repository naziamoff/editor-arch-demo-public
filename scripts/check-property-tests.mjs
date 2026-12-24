// Two checks on property tests that `pnpm verify` runs, so an agent or a person cannot skip them by accident.
//
// 1. Every `fc.assert(…)` in a test is awaited or returned. In fast-check 5 it returns a Promise: left on its own the
//    test passes and its failure only shows up among unhandled errors.
// 2. Every module in a folder listed in `property-tests.json` has a `<name>.property.test.ts` next to it, or is listed
//    there as exempt with a reason.
//
// `node scripts/check-property-tests.mjs` prints what is wrong and exits with 1.
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TEST_ROOT_LIST = ["apps", "packages"];

async function listFiles(dir) {
  const entryList = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const nested = await Promise.all(
    entryList.map((entry) => {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) return [];

      const path = join(dir, entry.name);

      return entry.isDirectory() ? listFiles(path) : [path];
    }),
  );

  return nested.flat();
}

/** True for `fc.assert(…)`; the repo always imports fast-check as `fc`. */
function isFcAssert(node) {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    node.expression.expression.text === "fc" &&
    node.expression.name.text === "assert"
  );
}

/** Awaited, returned, or the body of an arrow function, which returns it. */
function isHandled(call) {
  let node = call;

  while (ts.isParenthesizedExpression(node.parent)) node = node.parent;

  const { parent } = node;

  return ts.isAwaitExpression(parent) || ts.isReturnStatement(parent) || (ts.isArrowFunction(parent) && parent.body === node);
}

async function findUnawaitedAsserts() {
  const testFileList = (await Promise.all(TEST_ROOT_LIST.map((dir) => listFiles(join(ROOT, dir))))).flat().filter((path) => path.endsWith(".test.ts"));
  const problemList = [];

  for (const path of testFileList) {
    const text = await readFile(path, "utf8");

    if (!text.includes("fc.assert")) continue;

    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if (isFcAssert(node) && !isHandled(node)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());

        problemList.push(`${relative(ROOT, path)}:${line + 1}: fc.assert is not awaited; put \`await\` before it.`);
      }
      ts.forEachChild(node, visit);
    };

    visit(source);
  }

  return problemList;
}

async function findModulesWithoutPropertyTests() {
  const { directoryList } = JSON.parse(await readFile(join(ROOT, "property-tests.json"), "utf8"));
  const problemList = [];

  for (const { path, exempt = {} } of directoryList) {
    const nameList = await readdir(join(ROOT, path)).catch(() => null);

    if (nameList === null) {
      problemList.push(`property-tests.json: ${path} does not exist.`);
      continue;
    }

    const nameSet = new Set(nameList);
    const moduleList = nameList.filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts") && !name.endsWith(".d.ts"));

    for (const name of moduleList) {
      const testName = name.replace(/\.ts$/, ".property.test.ts");

      if (nameSet.has(testName) || name in exempt) continue;

      problemList.push(
        `${path}/${name}: no ${testName}. Write one for the rules it must keep for any input, or list it under "exempt" in property-tests.json with the reason.`,
      );
    }

    for (const name of Object.keys(exempt)) {
      if (!nameSet.has(name)) problemList.push(`property-tests.json: ${path}/${name} is exempt but does not exist.`);
      else if (nameSet.has(name.replace(/\.ts$/, ".property.test.ts")))
        problemList.push(`property-tests.json: ${path}/${name} is exempt but has a property test; take it off the list.`);
    }
  }

  return problemList;
}

const problemList = [...(await findUnawaitedAsserts()), ...(await findModulesWithoutPropertyTests())];

if (problemList.length > 0) {
  console.error(problemList.join("\n"));
  process.exit(1);
}

console.log("Property tests: every fc.assert is awaited, every listed module has a test or a reason.");
