import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

loadEnvConfig(process.cwd());

/*
 * Runs against the production build with the local Supabase stack:
 * `pnpm build && pnpm test:e2e`. Port 3000 must be free, because the sign-in
 * email links back to the configured app URL.
 */
export default defineConfig({
  testDir: "./e2e",
  // Needs its own build: see playwright.analytics.config.ts.
  testIgnore: ["analytics/**"],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm start",
    url: "http://localhost:3000/login",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
