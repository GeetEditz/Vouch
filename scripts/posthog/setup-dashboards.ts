/**
 * Creates or updates Vouch's PostHog dashboards. Safe to run again: dashboards and
 * insights are matched by name. Run with `pnpm analytics:setup`; needs
 * POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID (and NEXT_PUBLIC_POSTHOG_HOST)
 * in the environment. Each insight is described in docs/analytics.md.
 */
import { DASHBOARDS } from "./insights.ts";

const key = process.env.POSTHOG_PERSONAL_API_KEY;
const project = process.env.POSTHOG_PROJECT_ID;
const app = (process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com").replace(".i.posthog.com", ".posthog.com");

if (!key || !project) {
  console.error("Set POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID first.");
  process.exit(1);
}

type Row = { id: number; name: string; deleted?: boolean; dashboards?: number[] };
type Reply = Row & { results: Row[] };

async function api(path: string, method = "GET", body?: unknown): Promise<Reply> {
  const response = await fetch(`${app}/api/projects/${project}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`${method} ${path} failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
  return (await response.json()) as Reply;
}

const find = async (kind: "dashboards" | "insights", name: string) =>
  (await api(`/${kind}/?search=${encodeURIComponent(name)}&limit=100`)).results.find((row) => row.name === name && !row.deleted);

for (const board of DASHBOARDS) {
  const existing = await find("dashboards", board.name);
  const dashboard = existing ?? (await api("/dashboards/", "POST", { name: board.name, description: board.description }));
  console.log(`${existing ? "found" : "created"} ${board.name}`);
  for (const insight of board.insights) {
    const current = await find("insights", insight.name);
    const payload = { name: insight.name, description: insight.description, query: insight.query, dashboards: [dashboard.id] };
    if (current) await api(`/insights/${current.id}/`, "PATCH", { ...payload, dashboards: [...new Set([...(current.dashboards ?? []), dashboard.id])] });
    else await api("/insights/", "POST", payload);
    console.log(`  ${current ? "updated" : "added"} ${insight.name}`);
  }
}
