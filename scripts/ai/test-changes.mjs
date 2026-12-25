// Ways to turn tests green without fixing the code, found in the diff: for the reviewer to read, not a verdict.
//   node scripts/ai/test-changes.mjs <base commit or branch>
import { execFileSync } from "node:child_process";

const base = process.argv[2] ?? "origin/main";
const diff = execFileSync("git", ["diff", "--unified=0", `${base}...HEAD`], { encoding: "utf8", maxBuffer: 1 << 28 });
const RULE_LIST = [
  ["-", /\bexpect\s*[(.]/, "assertion removed or changed"],
  ["-", /^\s*(it|test)(\.\w+)*\(/, "test removed or renamed"],
  ["+", /\.(skip|only|todo|fails)\b/, "test switched off"],
  ["+", /\.(toBeTruthy|toBeDefined|toBeFalsy)\(\)/, "loose assertion"],
  ["+", /waitForTimeout/, "waits for time, not for a state"],
  ["+", /Stryker disable|@ts-expect-error|@ts-ignore|eslint-disable/, "check switched off"],
];
let file = "";
let count = 0;

for (const line of diff.split("\n")) {
  if (line.startsWith("--- a/")) file = line.slice(6);
  else if (line.startsWith("+++ b/")) file = line.slice(6);
  else if (!/^(---|\+\+\+)/.test(line)) {
    for (const [sign, pattern, what] of RULE_LIST) {
      const isTestRule = what !== "check switched off";
      if (line[0] === sign && pattern.test(line.slice(1)) && (!isTestRule || /\.(test|spec)\.tsx?$|^e2e\//.test(file))) {
        console.log(`${file}: ${what}: ${line.slice(1).trim().slice(0, 140)}`);
        count += 1;
      }
    }
  }
}
console.log(count === 0 ? "Nothing to explain." : `${count} to explain.`);
const guardList = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" }).split("\n").filter((path) => /^(\.dependency-cruiser\.cjs|stryker\.config\.mjs|vitest[\w.]*\.config\.ts|vitest\.mutation\.setup\.ts|\.claude\/|scripts\/check-)/.test(path));
if (guardList.length > 0) console.log(`Guards changed, a person's decision: ${guardList.join(", ")}`);
