import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/app/page-header";
import { requireAdmin } from "@/lib/admin";
import { overview } from "@/lib/admin/data";
import { analyticsSummary, KEY_EVENTS } from "@/lib/admin/posthog";

export const metadata: Metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

const EVENT_LABELS: Record<(typeof KEY_EVENTS)[number], string> = {
  signed_up: "Sign-ups",
  onboarding_completed: "Finished onboarding",
  run_started: "Runs started",
  run_completed: "Runs completed",
  draft_approved: "Drafts approved",
  email_sent: "Emails sent (worker events)",
};

function Stat({ label, value, href, note }: { label: string; value: number; href?: string; note?: string }) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="num mt-1 text-2xl font-semibold">{value.toLocaleString("en-IN")}</p>
      {note ? <p className="mt-0.5 text-xs text-muted-foreground">{note}</p> : null}
    </>
  );
  return href ? (
    <Link href={href} className="rounded-xl border p-4 transition-colors hover:bg-muted">
      {body}
    </Link>
  ) : (
    <div className="rounded-xl border p-4">{body}</div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4";

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [stats, analytics] = await Promise.all([overview(), analyticsSummary()]);
  const peak = analytics.ok ? Math.max(1, ...analytics.days.map((d) => d.visitors)) : 1;

  return (
    <>
      <PageHeader title="Overview" description="Everything in Vouch at a glance. Counts come straight from the database." />

      <Section title="People">
        <div className={GRID}>
          <Stat label="Accounts" value={stats.users} href="/admin/users" />
          <Stat label="Finished onboarding" value={stats.onboarded} href="/admin/users" />
          <Stat label="Gmail connected" value={stats.gmail} href="/admin/users" />
          <Stat label="Runs, last 24 hours" value={stats.runsToday} note={`${stats.runs7} in the last 7 days`} />
        </div>
      </Section>

      <Section title="Email">
        <div className={GRID}>
          <Stat label="Waiting to send" value={stats.queued} href="/admin/queue" note="Approved, in the queue" />
          <Stat label="Drafts awaiting approval" value={stats.drafts} />
          <Stat label="Sent, last 7 days" value={stats.sent7} href="/admin/queue" note={`${stats.sentTotal} ever`} />
          <Stat label="Failed, last 7 days" value={stats.failed7} href="/admin/queue" />
          <Stat label="Bounced, last 7 days" value={stats.bounced7} />
          <Stat label="Suppressed addresses" value={stats.suppressed} note="Never emailed again" />
        </div>
      </Section>

      <Section title="Jobs">
        <div className={GRID}>
          <Stat label="Open jobs" value={stats.openJobs} href="/admin/ingest" />
          <Stat label="Job boards" value={stats.boards} href="/admin/boards" />
        </div>
      </Section>

      <Section title="Analytics (PostHog)">
        {analytics.ok ? (
          <>
            <div className={GRID}>
              {KEY_EVENTS.map((event) => (
                <Stat key={event} label={EVENT_LABELS[event]} value={analytics.events[event] ?? 0} note="Last 7 days" />
              ))}
            </div>
            <div className="mt-4 rounded-xl border p-4">
              <p className="text-sm text-muted-foreground">Visitors per day, last 14 days</p>
              {analytics.days.length ? (
                <ol
                  className="mt-3 flex h-28 items-end gap-1"
                  aria-label={`Visitors per day: ${analytics.days.map((d) => `${d.day} ${d.visitors}`).join(", ")}`}
                >
                  {analytics.days.map((d) => (
                    <li key={d.day} className="flex flex-1 flex-col items-center justify-end gap-1" title={`${d.day}: ${d.visitors} visitors, ${d.pageviews} page views`}>
                      <span className="num text-[10px] text-muted-foreground">{d.visitors}</span>
                      <span className="w-full rounded-sm bg-primary" style={{ height: `${Math.max(4, (d.visitors / peak) * 80)}%` }} />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">No visits recorded yet.</p>
              )}
            </div>
          </>
        ) : (
          <p className="rounded-xl border p-4 text-sm text-muted-foreground">
            {analytics.reason === "not_configured"
              ? "To show analytics here, add POSTHOG_PERSONAL_API_KEY and POSTHOG_PROJECT_ID to the server’s environment."
              : "PostHog didn’t answer just now. Try again in a minute."}
          </p>
        )}
        <a href={analytics.dashboardUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm underline underline-offset-4">
          Open the full dashboards in PostHog
        </a>
      </Section>
    </>
  );
}
