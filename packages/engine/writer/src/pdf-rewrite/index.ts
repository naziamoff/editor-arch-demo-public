/**
 * pdf-rewrite (t1) — changing the operators a page already has.
 *
 * The `TextEdited` path: find a run's text in the content stream, replace it,
 * restyle it or remove it, and leave every other byte as it was. Split out of
 * `pdf-write`, which was over the size ceiling and about to grow by per-word
 * styling — docs/architecture.md names this as the package's next seam:
 * rewriting existing operators on one side, deciding each page's fate on the
 * other. `pdf-write` asks this package to rewrite and decides what to do when
 * it cannot.
 */

export {
  rewriteContent,
  type AppliedEdit,
  type RewriteStream,
  type RewriteFailure,
  type RewriteInput,
  type RewriteOutcome,
} from "./text-rewrite";
