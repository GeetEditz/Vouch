import { formatInTimeZone } from "date-fns-tz";
import type { Metadata } from "next";

import { PageHeader } from "@/components/app/page-header";
import { getProfile } from "@/lib/data/shell";
import { gmailConfig } from "@/lib/gmail/config";
import { getTemplatesView } from "@/lib/data/templates";
import { defaultOutreachMode } from "@/lib/outreach-mode";
import { resolvePlan } from "@/lib/plans";
import { backgroundSchema, readJson } from "@/lib/profile";
import { param, type SearchParams } from "@/lib/query";
import { parseSection } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

import { AccountsTab } from "./accounts-tab";
import { AutoReplyTab } from "./auto-reply-tab";
import { AutopilotTab } from "./autopilot-tab";
import { BlockedTab } from "./blocked-tab";
import { ConfigureTabs, type ConfigureSection } from "./configure-tabs";
import { FollowupTab } from "./followup-tab";
import { IntelligenceTab } from "./intelligence-tab";
import { OutreachTab } from "./outreach-tab";
import { TemplatesTab } from "./templates-tab";

export const metadata: Metadata = { title: "Configure" };

function aiBlocker(dailyLimit: number): string | null {
  if (dailyLimit <= 0) return "AI is not enabled on this plan";
  const hasKey = Boolean(process.env.OPENROUTER_API_KEY || process.env.ANTHROPIC_API_KEY);
  if (process.env.AI_ENABLED !== "true" || !hasKey) return "AI is not configured";
  return null;
}

export default async function ConfigurePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const profile = await getProfile();
  const supabase = await createClient();
  const today = formatInTimeZone(new Date(), profile.timezone, "yyyy-MM-dd");

  const [settings, templates, gmail, blocked, companies, usage, params] = await Promise.all([
    supabase.from("settings").select("*").eq("user_id", profile.id).single(),
    getTemplatesView(profile),
    supabase
      .from("connected_accounts")
      .select("email, scopes, status, connected_at")
      .eq("provider", "google")
      .maybeSingle(),
    supabase.from("blocked_companies").select("id, name, domain").order("created_at"),
    supabase.from("companies").select("name").order("name").limit(500),
    supabase.from("ai_usage").select("calls").eq("day", today),
    searchParams,
  ]);
  if (settings.error) throw new Error("Couldn’t load your settings.");

  const row = settings.data;
  const { limits } = resolvePlan(profile.plan, profile.plan_expires_at);
  const intelligence = parseSection("intelligence", row.intelligence);
  const blocker = aiBlocker(limits.aiActionsPerDay);

  const background = readJson(backgroundSchema, profile.background);
  const employer = background.work.find((job) => /present|current/i.test(job.period))?.company ?? "";
  const alreadyBlocked = (blocked.data ?? []).some(
    (b) => b.name.toLowerCase() === employer.toLowerCase(),
  );

  const sections: ConfigureSection[] = [
    {
      key: "autopilot",
      label: "Autopilot",
      content: (
        <AutopilotTab
          initial={parseSection("autopilot", row.autopilot)}
          planRuns={limits.runsPerDay}
        />
      ),
    },
    {
      key: "auto-reply",
      label: "Auto Reply",
      content: <AutoReplyTab initial={parseSection("auto_reply", row.auto_reply)} />,
    },
    {
      key: "intelligence",
      label: "Intelligence",
      content: (
        <IntelligenceTab
          initial={intelligence}
          unavailable={blocker}
          usedToday={(usage.data ?? []).reduce((sum, u) => sum + u.calls, 0)}
          dailyLimit={limits.aiActionsPerDay}
        />
      ),
    },
    {
      key: "templates",
      label: "Message Templates",
      content: (
        <TemplatesTab
          initial={templates.initial}
          sample={templates.sample}
          aiEmail={!blocker && intelligence.overrides.emailWriting === "ai"}
        />
      ),
    },
    {
      key: "accounts",
      label: "Connected Accounts",
      content: <AccountsTab gmail={gmail.data} canConnect={gmailConfig() !== null} notice={param(params, "gmail")} />,
    },
    {
      key: "followups",
      label: "Follow-up Settings",
      content: (
        <FollowupTab
          initial={parseSection("followup", row.followup)}
          planFollowups={limits.maxFollowups}
        />
      ),
    },
    {
      key: "outreach",
      label: "Outreach Mode",
      content: (
        <OutreachTab
          initial={parseSection("outreach", row.outreach)}
          planCap={limits.dailyEmailCap}
          fallback={defaultOutreachMode({
            plan: profile.plan,
            gmailConnectedAt: gmail.data?.connected_at ?? null,
            timezone: profile.timezone,
          })}
        />
      ),
    },
    {
      key: "blocked",
      label: "Blocked Companies",
      content: (
        <BlockedTab
          blocked={blocked.data ?? []}
          companies={(companies.data ?? []).map((c) => c.name)}
          suggestion={employer && !alreadyBlocked ? employer : null}
        />
      ),
    },
  ];

  const requested = param(params, "tab");
  return (
    <>
      <PageHeader title="Configure" />
      <ConfigureTabs
        sections={sections}
        initial={sections.some((s) => s.key === requested) ? requested : "autopilot"}
      />
    </>
  );
}
