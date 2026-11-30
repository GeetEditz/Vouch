import "server-only";

import { PostHog } from "posthog-node";

import { analyticsConfig, analyticsEnabled } from "./config";
import type { Flag } from "./flags";

/** Evaluated locally when a personal key is set, otherwise asked of PostHog. */
export async function isFlagOn(flag: Flag, userId: string): Promise<boolean> {
  if (!analyticsEnabled()) return false;
  try {
    const client = new PostHog(analyticsConfig.key, {
      host: analyticsConfig.host,
      personalApiKey: process.env.POSTHOG_PERSONAL_API_KEY || undefined,
      featureFlagsPollingInterval: 300_000,
      requestTimeout: 2000,
      flushAt: 1,
      flushInterval: 0,
    });
    const on = await client.isFeatureEnabled(flag, userId);
    await client.shutdown(1000);
    return on === true;
  } catch {
    return false;
  }
}
