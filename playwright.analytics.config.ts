import { defineConfig } from "@playwright/test";

import base from "./playwright.config";

/* Needs a build made with the stand-in analytics host: run `pnpm test:analytics`. */
export default defineConfig({ ...base, testDir: "./e2e/analytics", testIgnore: [] });
