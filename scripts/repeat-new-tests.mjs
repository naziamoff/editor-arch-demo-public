// Runs the tests this branch added or changed several times in a row, to catch a flaky test before it reaches main.
// Test files that differ from the base branch, committed or not, count as new: a new test usually lands in a file
// that already exists, so the whole file is repeated. Each test must pass every time; there are no retries, so one
// red run fails it.
//
//   pnpm test:repeat-new                       against origin/main
//   pnpm test:repeat-new --base origin/dev     against another branch
//
// Unit and integration tests run 5 times, e2e tests 2 times: an e2e run starts a browser and a dev server.
// A property test that fails on one run is not flaky: it found an input that breaks a rule. Its failure prints the
// seed and path that replay it.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const VITEST_RUN_COUNT = 5;
const E2E_RUN_COUNT = 2;

const { values: options } = parseArgs({
  options: { base: { type: "string", default: "origin/main" } },
});

function git(...args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
}

function changedFileList() {
  const [mergeBase] = git("merge-base", options.base, "HEAD");
  const pathSet = new Set([
    ...git("diff", "--name-only", "--diff-filter=AMR", mergeBase),
    ...git("ls-files", "--others", "--exclude-standard"),
  ]);

  return [...pathSet].filter((path) => existsSync(new URL(`../${path}`, import.meta.url))).sort();
}

const fileList = changedFileList();
const vitestFileList = fileList.filter((path) => /^(packages|apps)\/.+\.test\.ts$/.test(path));
const e2eFileList = fileList.filter((path) => /^e2e\/.+\.spec\.ts$/.test(path));

if (vitestFileList.length === 0 && e2eFileList.length === 0) {
  console.log(`No new or changed tests against ${options.base}: nothing to repeat.`);
  process.exit(0);
}

const resultList = [];

if (vitestFileList.length > 0) {
  console.log(`Running ${vitestFileList.length} test file(s) ${VITEST_RUN_COUNT} times:\n`);
  // `--repeats` counts the runs after the first one.
  resultList.push(
    spawnSync("pnpm", ["exec", "vitest", "run", "--repeats", String(VITEST_RUN_COUNT - 1), ...vitestFileList], { cwd: ROOT, stdio: "inherit" })
      .status === 0,
  );
}

if (e2eFileList.length > 0) {
  // Started the way `pnpm e2e` starts it: see playwright.config.ts.
  console.log(`\nRunning ${e2eFileList.length} e2e file(s) ${E2E_RUN_COUNT} times:\n`);
  resultList.push(
    spawnSync(
      "node",
      ["--no-experimental-strip-types", "node_modules/@playwright/test/cli.js", "test", "--repeat-each", String(E2E_RUN_COUNT), ...e2eFileList],
      { cwd: ROOT, stdio: "inherit" },
    ).status === 0,
  );
}

if (resultList.includes(false)) {
  console.error("\nA new or changed test failed on at least one run. A test that passes only some of the time is a bug.");
  process.exit(1);
}

console.log("\nEvery new or changed test passed on every run.");
