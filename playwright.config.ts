import { defineConfig, devices } from "@playwright/test";

// Not Vite's default 5173, so a dev server someone has open is neither in the way nor tested by mistake.
const PORT = 5178;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // No retries: a test that passes only the second time is a bug in the test or in the editor.
  retries: 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: BASE_URL,
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: `pnpm dev --port ${PORT} --strictPort`,
    url: BASE_URL,
    // The server of another worktree on this port would serve other code.
    reuseExistingServer: false,
  },
});
