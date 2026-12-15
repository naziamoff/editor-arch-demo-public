import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { workspaceAlias } from "./workspace-alias.ts";

export default defineConfig({
  root: "apps/host",
  plugins: [react()],
  resolve: { alias: workspaceAlias },
  build: { outDir: "../../dist", emptyOutDir: true },
  // The writer worker splits off fontkit and each font's loader: only ES workers can load chunks.
  worker: { format: "es" },
});
