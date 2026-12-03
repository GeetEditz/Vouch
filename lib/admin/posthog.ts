import "server-only";

import { analyticsConfig, uiHost } from "@/lib/analytics/config";
import { logError } from "@/lib/log";

export type AnalyticsSummary =
  | { ok: true; days: { day: string; visitors: number; pageviews: number }[]; events: Record<string, number>; dashboardUrl: string }
  | { ok: false; reason: "not_configured" | "failed"; dashboardUrl: string };

/** The events shown on the overview, from the last 7 days. */
export const KEY_EVENTS = ["signed_up", "onboarding_completed", "run_started", "run_completed", "draft_approved", "email_sent"] as const;

/**
 * A small read of PostHog for the admin overview. Needs a personal API key with
 * query access; it stays on the server and is never sent to the browser.
 */
export async function analyticsSummary(): Promise<AnalyticsSummary> {
  const key = process.env.POSTHOG_PERSONAL_API_KEY;
  const project = process.env.POSTHOG_PROJECT_ID;
  const base = uiHost(analyticsConfig.host);
  const dashboardUrl = project ? `${base}/project/${project}/dashboard` : base;
  if (!key || !project || !/^\d+$/.test(project)) return { ok: false, reason: "not_configured", dashboardUrl };

  const query = async (sql: string) => {
    const response = await fetch(`${base}/api/projects/${project}/query/`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query: { kind: "HogQLQuery", query: sql } }),
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`PostHog answered ${response.status}`);
    return ((await response.json()) as { results?: unknown[][] }).results ?? [];
  };

  try {
    const [daily, counts] = await Promise.all([
      query(
        "select toDate(timestamp) as day, count(distinct person_id), count() from events where event = '$pageview' and timestamp > now() - interval 14 day group by day order by day",
      ),
      query(
        `select event, count() from events where timestamp > now() - interval 7 day and event in (${KEY_EVENTS.map((e) => `'${e}'`).join(", ")}) group by event`,
      ),
    ]);
    return {
      ok: true,
      dashboardUrl,
      days: daily.map(([day, visitors, pageviews]) => ({ day: String(day), visitors: Number(visitors), pageviews: Number(pageviews) })),
      events: Object.fromEntries(counts.map(([event, count]) => [String(event), Number(count)])),
    };
  } catch (error) {
    logError("admin_posthog", { reason: error instanceof Error ? error.message : "unknown" });
    return { ok: false, reason: "failed", dashboardUrl };
  }
}
