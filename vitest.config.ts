import { defineConfig } from "vitest/config";
import { workspaceAlias } from "./workspace-alias.ts";

export default defineConfig({
  resolve: { alias: workspaceAlias },
  test: {
    environment: "node",
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
  },
});
