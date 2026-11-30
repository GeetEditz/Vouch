/** Analytics exists only when a project key is set, and never in unit tests. */
export const analyticsConfig = {
  key: process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "",
  host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
  environment: process.env.NEXT_PUBLIC_APP_ENV || "local",
  appVersion: process.env.NEXT_PUBLIC_APP_VERSION || "dev",
};

export const analyticsEnabled = (key: string = analyticsConfig.key, nodeEnv = process.env.NODE_ENV) => Boolean(key) && nodeEnv !== "test";

/** The dashboard's address for a given ingestion host. */
export const uiHost = (host: string) => host.replace(".i.posthog.com", ".posthog.com");
