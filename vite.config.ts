import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { workspaceAlias } from "./workspace-alias.ts";

export default defineConfig({
  root: "apps/host",
  plugins: [react()],
  resolve: { alias: workspaceAlias },
  build: { outDir: "../../dist", emptyOutDir: true },
});
