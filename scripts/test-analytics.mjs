/** Builds with a throwaway analytics key aimed at a local stand-in, then runs the browser test. */
import { spawnSync } from "node:child_process";

const env = {
  ...process.env,
  NEXT_PUBLIC_POSTHOG_KEY: "phc_local_test",
  NEXT_PUBLIC_POSTHOG_HOST: "http://127.0.0.1:54999",
};

for (const command of ["pnpm build", "pnpm exec playwright test -c playwright.analytics.config.ts"]) {
  const { status } = spawnSync(command, { env, stdio: "inherit", shell: true });
  if (status !== 0) process.exit(status ?? 1);
}
