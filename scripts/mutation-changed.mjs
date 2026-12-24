// Mutation testing on what this branch changed: the `.ts` modules under `packages/` and `apps/` that differ from the
// base branch, committed or not. Stryker changes each one a small way at a time and runs the tests that cover the
// change; the survivors are listed as `file:line` with what was changed, for whoever wrote the tests to go through.
//
//   pnpm mutation:changed                       against origin/main
//   pnpm mutation:changed --base origin/dev     against another branch
//   pnpm mutation:changed --break 80            fail below 80% on the changed modules
//   pnpm mutation:changed --summary <file>      also append the summary there as Markdown (CI: $GITHUB_STEP_SUMMARY)
//
// Tests, type declarations, test helpers (`testing/`) and `.tsx` views are left out: the views are checked by hand.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const REPORT = new URL("../reports/mutation/mutation.json", import.meta.url);

const { values: options } = parseArgs({
  options: {
    base: { type: "string", default: "origin/main" },
    break: { type: "string" },
    summary: { type: "string" },
  },
});

function git(...args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).split("\n").filter(Boolean);
}

function isMutable(path) {
  return (
    /^(packages|apps)\/.+\.ts$/.test(path) &&
    !/\.test\.ts$/.test(path) &&
    !path.endsWith(".d.ts") &&
    !path.split("/").includes("testing") &&
    existsSync(new URL(`../${path}`, import.meta.url))
  );
}

function changedModuleList() {
  const [mergeBase] = git("merge-base", options.base, "HEAD");
  const pathSet = new Set([
    ...git("diff", "--name-only", "--diff-filter=AMR", mergeBase),
    ...git("ls-files", "--others", "--exclude-standard"),
  ]);

  return [...pathSet].filter(isMutable).sort();
}

const DETECTED = new Set(["Killed", "Timeout"]);
const UNDETECTED = new Set(["Survived", "NoCoverage"]);

function scoreOf(mutantList) {
  const detected = mutantList.filter((mutant) => DETECTED.has(mutant.status)).length;
  const valid = detected + mutantList.filter((mutant) => UNDETECTED.has(mutant.status)).length;

  return valid === 0 ? null : (detected / valid) * 100;
}

function percent(score) {
  return score === null ? "—" : `${score.toFixed(1)}%`;
}

async function summarise() {
  const report = JSON.parse(await readFile(REPORT, "utf8"));
  const fileList = Object.entries(report.files).map(([path, file]) => ({ path, ...file }));
  const all = fileList.flatMap((file) => file.mutants);
  const lineList = [`### Mutation testing: ${percent(scoreOf(all))} on ${fileList.length} changed module(s)`, ""];

  lineList.push("| Module | Score | Survived | Not covered |", "| --- | --- | --- | --- |");
  for (const file of fileList) {
    const count = (status) => file.mutants.filter((mutant) => mutant.status === status).length;

    lineList.push(`| \`${file.path}\` | ${percent(scoreOf(file.mutants))} | ${count("Survived")} | ${count("NoCoverage")} |`);
  }

  const survivorList = fileList.flatMap((file) => {
    const sourceLineList = file.source.split("\n");

    return file.mutants
      .filter((mutant) => UNDETECTED.has(mutant.status))
      .map((mutant) => {
        const { line } = mutant.location.start;
        const original = (sourceLineList[line - 1] ?? "").trim();
        const replacement = (mutant.replacement ?? "").replace(/\s+/g, " ").slice(0, 80);

        return `- \`${file.path}:${line}\` ${mutant.status === "NoCoverage" ? "not covered" : "survived"}, ${mutant.mutatorName}: \`${original.slice(0, 100)}\` → \`${replacement}\``;
      });
  });

  if (survivorList.length > 0) {
    lineList.push("", "<details><summary>Survivors</summary>", "", ...survivorList, "", "</details>");
  }

  return { markdown: `${lineList.join("\n")}\n`, score: scoreOf(all) };
}

const moduleList = changedModuleList();

if (moduleList.length === 0) {
  const message = `### Mutation testing\n\nNo changed modules against ${options.base}: nothing to mutate.\n`;

  console.log(message);
  if (options.summary !== undefined) await appendFile(options.summary, message);
  process.exit(0);
}

console.log(`Mutating ${moduleList.length} changed module(s) against ${options.base}:\n${moduleList.map((path) => `  ${path}`).join("\n")}\n`);

const run = spawnSync("pnpm", ["exec", "stryker", "run", "--mutate", moduleList.join(","), "--reporters", "clear-text,html,json"], {
  cwd: ROOT,
  stdio: "inherit",
});

if (run.status !== 0) process.exit(run.status ?? 1);

const { markdown, score } = await summarise();

console.log(`\n${markdown}`);
if (options.summary !== undefined) await appendFile(options.summary, markdown);

if (options.break !== undefined && score !== null && score < Number(options.break)) {
  console.error(`Mutation score ${percent(score)} is below ${options.break}% on the changed modules.`);
  process.exit(1);
}
