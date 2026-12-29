import { defineConfig } from "@playwright/test";
import config from "./playwright.config";

// Never run the release suite against an unrelated dev server or stale build.
const baseURL = "http://127.0.0.1:3101";

export default defineConfig(config, {
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 2,
  use: { baseURL, actionTimeout: 12_000 },
  webServer: {
    command: "pnpm start --hostname 127.0.0.1 --port 3101",
    url: baseURL,
    reuseExistingServer: false,
  },
});
