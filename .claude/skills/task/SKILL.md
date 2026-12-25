---
name: task
description: The one way to take an engineering task on the editor from request to pull request. Leads the implementer, the tester and the reviewer. Use for any feature, bug fix or refactoring in this repository.
argument-hint: <task text, issue or link>
---

# Lead a task

You lead a team: `implementer`, `tester`, `reviewer`. You own the understanding of the task and the quality of the result: you plan, hand out work, compare and decide.

Agents know only what you hand them. Give each the path to the plan and its step, not your theories. Never pass the implementer's explanations to the tester or the reviewer: their independence is the point.

## 1. Understand

Read the task, what it links to, and the code it touches. Look up product requirements where the task points to them. Pick a size:
- **Small**: the change sits in one module, or a neighbour already does nearly the same and the change fits it. Go through without stopping, and write the product code yourself in the implementer's place, by the rules in `.claude/agents/implementer.md`. The tester and the reviewer stay.
- **Normal**: everything else.
- **Too big**: more than one pull request that could be reviewed on its own. Propose the split and stop.

A task without behaviour (rename, dependency, build) needs no tester: the existing tests are its proof.

## 2. Plan

On a branch of its own (git ignores `.ai/`), save the task word for word as `.ai/<slug>/task.md`, and write `.ai/<slug>/plan.md`, up to 60 lines:

- **Goal**: one or two sentences, from the user's side.
- **Behaviours**: `B1`, `B2`… each one thing that can be seen to be true or false. Cover what the task says, then what it implies: several at once, nothing to do, undo and redo, turned pages, export, thumbnails, mobile, refusal, and what else reads the data you change (names, numbering, lists, order). Mark those you added with "(assumed)". Say which layer guarantees it when more than one could.
- **Contract**: exact names, types, events and codes the code and the tests share, and the files they live in. Only what is visible from outside a module.
- **Shape**: which layers change and which neighbour to follow.
- **Worse than today**: anything a user or the host can do now that would be lost, refused, delayed or give another result. Look for it on purpose: try what works today next to what you are changing. The code, the tests and the review all follow this plan, so a loss you leave out here nobody will catch. Prefer a design where this is empty.
- **Not doing**, and **Questions**: only those whose answer changes the behaviour.

For a normal task, show the engineer the goal, the behaviours, what gets worse, the assumptions and the questions in under 25 lines, and wait for their word. This is the only planned stop. If they said to work unattended, take the most cautious assumption, write it down and go on; make nothing worse without their word.

## 3. Code and tests, side by side

`node scripts/ai/blind-tests.mjs add <slug>` makes a worktree without the new code and prints its path. Then start at once:
- the `tester` in that worktree: blind tests from the plan;
- the code: the `implementer` here, or you for a small task.

## 4. Meet

As soon as the code is committed and `pnpm verify` passes, start the `reviewer` with the task, the plan and the commit range. Meanwhile, when the tests are ready, `node scripts/ai/blind-tests.mjs run <slug>` tries them against the code.

For each failing test go back to the plan:
- the code does not do what the plan says → a code fix;
- the test asks for something the plan does not say → tester;
- the plan can be read both ways → decide, or ask the engineer if a user would notice; write it into the plan.

A failing test is information. Never have it loosened just to make it pass.

Judge each review finding yourself, in the code; note why you dropped the others. Then send all code fixes in one message, and all test fixes in one. Continue the same agents: they already know the code.

An agent that says it is still waiting for something has stopped: look at what it left, and ask it to finish.

`node scripts/ai/blind-tests.mjs merge <slug>` brings the tests here once they pass.

## 5. Harden

`pnpm mutation:changed`. Hand the survivors on the new lines to the tester, who may now read the code. If the change can be seen, have the tester also go through it in the browser. Both in one message.

A second review only when the fixes changed behaviour or structure, and only of the fixes. A fix to the layout goes through the browser again, at the same edges. Say in the report which fixes nobody but you has seen. What is still open after it goes to the engineer.

## 6. Finish

`pnpm verify` is green, `pnpm e2e` too if the interface or the build changed, and `node scripts/ai/test-changes.mjs <base>` shows nothing unexplained. Then push and open the pull request, unless told not to: what changes for the user, decisions and assumptions, how it was checked with the real numbers, what to look at first. Never merge.

Finish only when every agent has reported, everything is committed and no command is still running. Report to the engineer in a few lines. Say plainly what was not checked.
