// Lets the tester write tests without the code in sight, and still try them against it.
//   node scripts/ai/blind-tests.mjs add <slug>     a worktree at this commit, before the code, with the plan; prints its path
//   node scripts/ai/blind-tests.mjs run <slug>     its committed tests over the code committed here: result only, nothing changes here
//   node scripts/ai/blind-tests.mjs merge <slug>   brings the tests here and removes the worktree
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const [command, slug] = process.argv.slice(2);
if (!["add", "run", "merge"].includes(command) || !/^[a-z0-9-]+$/.test(slug ?? "")) fail("usage: blind-tests.mjs add|run|merge <slug>");

function fail(message) {
  console.error(message);
  process.exit(1);
}

const read = (file, args, cwd) => execFileSync(file, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const root = read("git", ["rev-parse", "--show-toplevel"]);
const branch = `tests/${slug}`;
// Beside the repository, not inside: vitest, tsc and the boundary rules would pick up a copy inside.
const blindPath = join(dirname(root), `${basename(root)}--tests-${slug}`);
const triedPath = `${blindPath}-tried`;
const install = (path) => read("pnpm", ["install", "--frozen-lockfile", "--prefer-offline", "--silent"], path);
const removeTried = () => existsSync(triedPath) && read("git", ["worktree", "remove", "--force", triedPath], root);

if (command === "add") {
  read("git", ["worktree", "add", "-q", "-b", branch, blindPath, "HEAD"], root);
  const plan = join(root, ".ai", slug);
  if (existsSync(plan)) cpSync(plan, join(blindPath, ".ai", slug), { recursive: true });
  install(blindPath);
  console.log(blindPath);
  process.exit(0);
}

if (read("git", ["status", "--porcelain"], blindPath) !== "") fail(`${blindPath} has uncommitted changes: the tester has to commit them.`);
const base = read("git", ["merge-base", "HEAD", branch], root);
const testList = read("git", ["diff", "--name-only", "--diff-filter=d", base, branch], root).split("\n").filter(Boolean);
const strayList = testList.filter((file) => !/\.(test|spec)\.tsx?$|^e2e\/|\/testing\//.test(file));
if (testList.length === 0) fail("The tests branch has no commits yet.");
if (strayList.length > 0) fail(`The tests branch changes more than tests:\n${strayList.join("\n")}`);

if (command === "merge") {
  read("git", ["merge", "-q", "--no-edit", branch], root);
  read("git", ["worktree", "remove", "--force", blindPath], root);
  read("git", ["branch", "-D", branch], root);
  console.log("merged");
} else {
  removeTried();
  read("git", ["worktree", "add", "-q", "--detach", triedPath, "HEAD"], root);
  let failed = false;
  try {
    read("git", ["merge", "-q", "--no-edit", branch], triedPath);
    install(triedPath);
    const unitList = testList.filter((file) => /\.test\.tsx?$/.test(file));
    const checkList = [["type-check"], ...(unitList.length > 0 ? [["exec", "vitest", "run", ...unitList]] : []), ...(testList.some((file) => file.startsWith("e2e/")) ? [["e2e"]] : [])];
    for (const args of checkList) failed = spawnSync("pnpm", args, { cwd: triedPath, stdio: "inherit" }).status !== 0 || failed;
  } finally {
    removeTried();
  }
  process.exit(failed ? 1 : 0);
}
