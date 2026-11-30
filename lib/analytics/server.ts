import "server-only";

import { after } from "next/server";
import { PostHog } from "posthog-node";

import { logError } from "@/lib/log";

import { analyticsConfig, analyticsEnabled } from "./config";
import type { EventName, EventProps } from "./events";
import { sanitize } from "./sanitize";

export type ServerEvent = { [E in EventName]: { event: E; properties: EventProps[E] } }[EventName];

/** Sends and flushes before returning. Never throws. */
export async function sendEvents(userId: string, events: ServerEvent[]): Promise<void> {
  if (!analyticsEnabled() || !events.length) return;
  try {
    const client = new PostHog(analyticsConfig.key, { host: analyticsConfig.host, flushAt: 1, flushInterval: 0, requestTimeout: 3000 });
    for (const { event, properties } of events) {
      client.capture({
        distinctId: userId,
        event,
        properties: { ...sanitize(properties), environment: analyticsConfig.environment, app_version: analyticsConfig.appVersion },
      });
    }
    await client.shutdown(3000);
  } catch {
    logError("analytics", { count: events.length });
  }
}

/** Records one event after the response has gone, so nobody waits for analytics. */
export function trackServer<E extends EventName>(userId: string, event: E, properties: EventProps[E]): void {
  if (!analyticsEnabled()) return;
  try {
    after(() => sendEvents(userId, [{ event, properties } as ServerEvent]));
  } catch {
    // Outside a request: send without holding anything up.
    void sendEvents(userId, [{ event, properties } as ServerEvent]);
  }
}
