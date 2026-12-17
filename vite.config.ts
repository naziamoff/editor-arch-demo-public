import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { MESSAGES_SOURCE_PATH, writeMessagesTypes } from "./scripts/generate-messages-types.mjs";
import { workspaceAlias } from "./workspace-alias.ts";

/**
 * Keeps `locales/en.d.json.ts` in step with `en.json` while the dev server runs, so a text added or changed is typed
 * at once. CI still checks the committed file (`pnpm verify`).
 */
function messagesTypes(): Plugin {
  return {
    name: "editor:messages-types",
    apply: "serve",
    buildStart: async () => {
      await writeMessagesTypes();
    },
    configureServer(server) {
      server.watcher.add(MESSAGES_SOURCE_PATH);
      server.watcher.on("change", (path) => {
        if (path === MESSAGES_SOURCE_PATH) {
          writeMessagesTypes().catch((error: unknown) => server.config.logger.error(`messages types: ${String(error)}`));
        }
      });
    },
  };
}

export default defineConfig({
  root: "apps/host",
  plugins: [react(), messagesTypes()],
  resolve: { alias: workspaceAlias },
  build: { outDir: "../../dist", emptyOutDir: true },
});
