// A check that `pnpm verify` runs: a test never swaps a module for a fake from the inside.
//
// `vi.mock` and `vi.doMock` replace any import, the module under test included, so a test can pass on a fake while the
// real code is never run. `vi.spyOn` on an imported module does the same to one function. Code here takes what it
// depends on from outside, through a contract (document-core gets its writer as a `DocumentWriter`), so a test hands a
// fake in through that contract instead. A test may spy only on a global such as `console` or `Date`.
//
// When a test needs to replace something no contract lets it pass in, the product code needs that contract: a person
// decides that, not the test.
//
// `node scripts/check-test-doubles.mjs` prints what is wrong and exits with 1.
import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TEST_ROOT_LIST = ["apps", "packages"];
const TEST_FILE = /\.test\.tsx?$/;
const MODULE_MOCK_LIST = ["mock", "doMock"];
const SPYABLE_GLOBAL_LIST = ["console", "Date", "Math", "globalThis", "window", "document", "performance", "crypto"];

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

/** The method name for `vi.<name>(…)`, or null for any other call. */
function viMethodName(node) {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return null;

  const { expression, name } = node.expression;

  return ts.isIdentifier(expression) && expression.text === "vi" ? name.text : null;
}

/** What is wrong with this call, or null. */
function describeProblem(node) {
  const methodName = viMethodName(node);

  if (methodName === null) return null;

  if (MODULE_MOCK_LIST.includes(methodName))
    return `vi.${methodName} swaps a module for a fake. Pass the fake in through the contract the code takes instead.`;

  if (methodName !== "spyOn") return null;

  const [target] = node.arguments;

  if (target !== undefined && ts.isIdentifier(target) && SPYABLE_GLOBAL_LIST.includes(target.text)) return null;

  return `vi.spyOn may only watch a global (${SPYABLE_GLOBAL_LIST.join(", ")}). Pass a fake in through the contract the code takes instead.`;
}

async function findModuleMocks() {
  const testFileList = (await Promise.all(TEST_ROOT_LIST.map((dir) => listFiles(join(ROOT, dir))))).flat().filter((path) => TEST_FILE.test(path));
  const problemList = [];

  for (const path of testFileList) {
    const text = await readFile(path, "utf8");

    if (!text.includes("vi.")) continue;

    const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node) => {
      const problem = describeProblem(node);

      if (problem !== null) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());

        problemList.push(`${relative(ROOT, path)}:${line + 1}: ${problem}`);
      }
      ts.forEachChild(node, visit);
    };

    visit(source);
  }

  return problemList;
}

const problemList = await findModuleMocks();

if (problemList.length > 0) {
  console.error(problemList.join("\n"));
  process.exit(1);
}

console.log("Test doubles: no test swaps a module for a fake from the inside.");
