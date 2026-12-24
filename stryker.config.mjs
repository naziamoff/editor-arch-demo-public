// Mutation testing: Stryker changes the code one small way at a time (`<` to `<=`, a condition to `true`, a line
// removed) and runs the tests that cover the change. A mutant the tests let through marks a gap in them.
//
// `pnpm mutation` runs it on the modules below; `pnpm mutation --mutate <path>` on others. Not part of `pnpm verify`:
// each mutant reruns tests, so a run takes minutes (about 2.5 for the modules below), not seconds.
/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  vitest: { configFile: "vitest.mutation.config.ts" },
  coverageAnalysis: "perTest",
  // Mutants in module-level tables (glyph names, code pages) rerun every test of the file and took half the time; a
  // table is better checked by a test over the table itself.
  ignoreStatic: true,
  mutate: [
    "packages/engine/pdflib/src/pdf-syntax/content-stream.ts",
    "packages/engine/pdflib/src/pdf-syntax/font-encoding.ts",
    "packages/document-core/src/model/document-session.ts",
    "packages/document-core/src/model/document-state.ts",
    "packages/document-core/src/model/form-field-name.ts",
    "packages/document-core/src/model/mark-rule.ts",
    "packages/editor/src/shared/lib/page-order.ts",
    "packages/editor/src/shared/lib/wrap-text-to-lines.ts",
  ],
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  tempDirName: ".stryker-tmp",
  thresholds: { high: 80, low: 60, break: null },
};
