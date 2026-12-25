# PDF editor

A PDF editor as an SDK a host page mounts. pnpm monorepo, TypeScript, React 19, vitest, Playwright.

## Map

| Package | Holds | May import |
| --- | --- | --- |
| `packages/document-core` | The document: immutable state, history, marks, page operations. No browser, no PDF library | `geometry`, `engine-contract` |
| `packages/engine-contract` | Ports between the core and the engines, shared page types | nothing |
| `packages/engine/pdfjs`, `packages/engine/pdflib` | Adapters: read and draw pages; write bytes | `engine-contract`, types only |
| `packages/editor` | The interface, by FSD: `app → surfaces → widgets → features → entities → shared` | `document-core` types, `ui-kit`, `geometry` |
| `packages/sdk` | The host's API; the only place engines are created | all of the above |
| `apps/host` | Demo page | `sdk` only |

`README.md` explains each part in depth. Read the section you need, not all of it: `grep -n '^##' README.md`.

A change travels: feature `ui` → feature `model` → `useSubmitChange` → core primitive (`document-core/src/model/primitive.ts`, `document-state.ts`) → writer. Before a new feature, read a neighbour of the same shape: `delete-pages` for a page action, `delete-object` for the selected object's bar, `shapes` for a tool with options.

## Rules checks do not catch

- One user action is one `ChangeKind`, so it is one undo step.
- A host event goes out from the feature's `model`, after the core accepted the change. Never put document text in an event.
- Errors are thrown where the cause is seen, with a `fault` code; whoever owns the operation reports it, once.
- What two features share goes to a lower layer. Features never import each other.
- Interface texts live in `packages/editor/src/shared/i18n/locales`; then run `pnpm i18n:types`.
- Names say what happens. Comments say why, in English, and only where the code cannot.
- When behaviour described in `README.md` changes, change `README.md` (Ukrainian) in the same PR.

## Checks

- `pnpm verify`: types, package boundaries, property-test rules, unit and integration tests. About 15 s. Must pass before every commit that ends a step.
- `pnpm mutation:changed`: which breakages of the changed modules no test notices.
- `pnpm e2e`: the browser paths.

When a check fails, change the code, not the check. Boundary rules, mutation settings, skipped or weakened tests are a person's decision.

Which tests a change needs: `docs/ai/testing.md`.

Any task goes through `/task`. A task may quote requirement IDs such as `ORG-7`; their text lives outside this repository, and the engineer gives the path. Quote the ID in the plan and in test names where it helps, never the text.

This repository is public: no private repositories, documents, customer or tenant names, requirement texts or figures in code, commits or pull requests. Changes reach `main` only through a pull request a person merges.
