# Tests

A test exists to fail when the behaviour breaks. Write the cheapest one that would.

## What a change needs

Every row that applies.

| The change | Tests |
| --- | --- |
| Logic of a module in `document-core` or an editor `model` | Example-based unit test of the new behaviour |
| A rule that holds for any input (order, names, undo, geometry) | Also a property test, `<module>.property.test.ts`, with 2–3 examples beside it |
| A new kind of thing written to the file | Integration test in `packages/sdk/src`: open, change, export, read the file back |
| Something only a browser has that no e2e covers yet | One e2e in `e2e/` |
| A new control: button, menu item, option | Press each one and check its own effect, on every surface that has it; check it is absent where it must be |
| A package boundary or an architecture rule | A check that fails `pnpm verify` |

A new primitive also needs a generator in `document-session.property.test.ts`; types fail until it is there.

A new shape or a new field type travels a path e2e already covers, so it gets an integration test, not an e2e.

## How

- Name the behaviour, not the function: "keeps the rest in order", not "orderMark works".
- Assert the exact result: `toEqual([...])`. `toBeDefined`, `toBeTruthy`, `length > 0` pass for almost any code.
- Check what must stay the same as well as what must change: the other pages, the other marks, the history after a refusal.
- One control per check: when two buttons share a component, a test that presses only one lets the other do the wrong thing.
- A test that repeats a constant, a locale file or a one-line mapping checks nothing: leave it out.
- Use the real modules. Fakes only stand in for ports (`document-core/src/testing/fake-writer.ts`) and for what is outside the product: network, time, files. `openLikeTheEditor` in `packages/sdk/src/testing` gives the real reader, core and writer.
- `await fc.assert(...)`: without `await` a broken rule still shows green.
- In e2e, wait for a state, never for time, and check the exported file rather than the screen.

## Surviving mutants

`pnpm mutation:changed` prints each as `file:line` with the breakage. For each one:

1. Not covered: write this test first.
2. Covered but unchecked: assert what the change did.
3. Same behaviour either way: simplify the code. If it cannot be simplified, list it for the engineer.
4. A test that compares an error's wording or the code's structure only to kill a mutant is worse than the mutant. Leave it and say so.
