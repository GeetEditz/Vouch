/**
 * Worker analytics: a plain POST to PostHog. Fire and forget, with a timeout. It
 * never throws and never holds up the worker. Off without POSTHOG_KEY.
 */
import type { EventName, EventProps } from "../../../lib/analytics/events.ts";
import { sanitize } from "../../../lib/analytics/sanitize.ts";

export type WorkerTracker = <E extends EventName>(userId: string, event: E, properties: EventProps[E]) => void;

export function workerTracker(env: (name: string) => string | undefined, doFetch: typeof fetch = fetch): WorkerTracker {
  const key = env("POSTHOG_KEY");
  const host = env("POSTHOG_HOST") || "https://us.i.posthog.com";
  const environment = env("APP_ENV") || "production";
  return (userId, event, properties) => {
    if (!key) return;
    try {
      const request = doFetch(`${host}/i/v0/e/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: key, event, distinct_id: userId, properties: { ...sanitize(properties), environment } }),
        signal: AbortSignal.timeout(2000),
      }).then(
        (response) => void response.body?.cancel(),
        () => undefined,
      );
      // Lets the request finish after the worker has answered.
      (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime?.waitUntil(request);
    } catch {
      // Never the worker's problem.
    }
  };
}
