// Who may edit what: the implementer writes no tests, the tester no product code, the reviewer nothing.
// Runs before every Edit and Write. `agent_type` is there only when a subagent makes the call.
import { readFileSync } from "node:fs";

const { agent_type: role, tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
const path = input?.file_path ?? input?.notebook_path ?? "";
const isTest = /\.(test|spec)\.tsx?$|\/e2e\/|\/testing\//.test(path);
const isGuard = /\/(\.dependency-cruiser\.cjs|stryker\.config\.mjs|vitest[\w.]*\.config\.ts|vitest\.mutation\.setup\.ts)$|\/\.claude\/|\/scripts\/check-[\w-]+\.mjs$/.test(path);

function refuse(reason) {
  process.stderr.write(reason);
  process.exit(2);
}

if (["implementer", "tester", "reviewer"].includes(role) && isGuard) refuse(`${path} is a guard: only a person changes it. Report why it is in the way and go on without it.`);
if (role === "implementer" && isTest) refuse("The tester writes the tests. If a test looks wrong, report it: which one, and which line of the plan it contradicts.");
if (role === "tester" && !isTest) refuse("The tester changes only tests, fixtures and test helpers. If the code is wrong, report the failing test instead of fixing it.");
if (role === "reviewer") refuse("The reviewer changes nothing. Report the finding.");
