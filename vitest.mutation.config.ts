import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config.ts";

// The test setup Stryker runs under: the usual one, with fast-check's seed fixed so a mutant is killed or survives the
// same way on every run.
export default mergeConfig(base, defineConfig({ test: { setupFiles: ["./vitest.mutation.setup.ts"] } }));
