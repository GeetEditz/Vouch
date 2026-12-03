import "server-only";

import { earliestSend } from "@/lib/admin/next-send";
import { parseSection } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";

const DAY = 86_400_000;

function check<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`Couldn’t load ${what}.`);
  return result.data as T;
}

const count = async (query: PromiseLike<{ count: number | null; error: { message: string } | null }>, what: string) => {
  const result = await query;
  if (result.error) throw new Error(`Couldn’t count ${what}.`);
  return result.count ?? 0;
};

/** Sign-in addresses, which live in Supabase Auth rather than in a table. */
async function accountEmails() {
  const emails = new Map<string, { email: string; lastSignIn: string | null }>();
  const admin = createAdminClient();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error("Couldn’t load accounts.");
    for (const user of data.users) emails.set(user.id, { email: user.email ?? "", lastSignIn: user.last_sign_in_at ?? null });
    if (data.users.length < 1000) break;
  }
  return emails;
}

export async function overview() {
  const admin = createAdminClient();
  const since = (days: number) => new Date(Date.now() - days * DAY).toISOString();
  const head = { count: "exact", head: true } as const;
  const [users, onboarded, gmail, runs7, runsToday, drafts, queued, sent7, sentTotal, failed7, bounced7, suppressed, openJobs, boards] = await Promise.all([
    count(admin.from("profiles").select("id", head), "users"),
    count(admin.from("profiles").select("id", head).eq("onboarded", true), "onboarded users"),
    count(admin.from("connected_accounts").select("id", head).eq("provider", "google").eq("status", "active"), "Gmail connections"),
    count(admin.from("runs").select("id", head).gte("created_at", since(7)), "runs"),
    count(admin.from("runs").select("id", head).gte("created_at", since(1)), "runs"),
    count(admin.from("outreach").select("id", head).eq("status", "draft"), "drafts"),
    count(admin.from("outreach").select("id", head).eq("status", "scheduled"), "queued emails"),
    count(admin.from("outreach").select("id", head).eq("status", "sent").gte("sent_at", since(7)), "sent emails"),
    count(admin.from("outreach").select("id", head).eq("status", "sent"), "sent emails"),
    count(admin.from("outreach").select("id", head).eq("status", "failed").gte("updated_at", since(7)), "failed emails"),
    count(admin.from("outreach").select("id", head).not("bounced_at", "is", null).gte("bounced_at", since(7)), "bounces"),
    count(admin.from("suppression_list").select("email", head), "suppressed addresses"),
    count(admin.from("jobs").select("id", head).is("closed_at", null), "open jobs"),
    count(admin.from("boards").select("id", head), "boards"),
  ]);
  return { users, onboarded, gmail, runs7, runsToday, drafts, queued, sent7, sentTotal, failed7, bounced7, suppressed, openJobs, boards };
}

export type AdminUser = Awaited<ReturnType<typeof usersOverview>>[number];

export async function usersOverview() {
  const admin = createAdminClient();
  const [emails, profiles, settings, accounts, outreach, runs] = await Promise.all([
    accountEmails(),
    admin.from("profiles").select("id, full_name, plan, plan_expires_at, timezone, onboarded, autopilot_paused, created_at").order("created_at", { ascending: false }).then((r) => check(r, "profiles")),
    admin.from("settings").select("user_id, outreach, autopilot").then((r) => check(r, "settings")),
    admin.from("connected_accounts").select("user_id, status, connected_at").eq("provider", "google").then((r) => check(r, "Gmail connections")),
    admin.from("outreach").select("user_id, status, scheduled_for, sent_at").in("status", ["draft", "scheduled", "sent", "failed"]).then((r) => check(r, "emails")),
    admin.from("runs").select("user_id, created_at").gte("created_at", new Date(Date.now() - 7 * DAY).toISOString()).then((r) => check(r, "runs")),
  ]);
  const settingsBy = new Map(settings.map((s) => [s.user_id, s]));
  const accountBy = new Map(accounts.map((a) => [a.user_id, a]));
  const now = new Date();

  return profiles.map((profile) => {
    const outreachSettings = parseSection("outreach", settingsBy.get(profile.id)?.outreach);
    const autopilot = parseSection("autopilot", settingsBy.get(profile.id)?.autopilot);
    const mine = outreach.filter((o) => o.user_id === profile.id);
    const rules = {
      timezone: profile.timezone,
      windowStart: outreachSettings.windowStart,
      windowEnd: outreachSettings.windowEnd,
      weekdaysOnly: outreachSettings.weekdaysOnly,
    };
    const nextSend = mine
      .filter((o) => o.status === "scheduled")
      .map((o) => earliestSend(o.scheduled_for, now, rules))
      .filter((d): d is Date => d !== null)
      .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
    const lastSent = mine
      .map((o) => o.sent_at)
      .filter((d): d is string => Boolean(d))
      .sort()
      .at(-1) ?? null;
    const account = accountBy.get(profile.id);
    return {
      id: profile.id,
      name: profile.full_name,
      email: emails.get(profile.id)?.email ?? "",
      lastSignIn: emails.get(profile.id)?.lastSignIn ?? null,
      plan: profile.plan,
      planExpired: Boolean(profile.plan_expires_at && Date.parse(profile.plan_expires_at) < Date.now()),
      joined: profile.created_at,
      onboarded: profile.onboarded,
      timezone: profile.timezone,
      gmail: account?.status ?? null,
      window: `${outreachSettings.windowStart}–${outreachSettings.windowEnd}${outreachSettings.weekdaysOnly ? ", weekdays" : ", every day"}`,
      dailyCap: outreachSettings.dailyEmailCap,
      autopilot: autopilot.mode === "manual" ? "Off" : profile.autopilot_paused ? "Paused" : "On",
      runs7: runs.filter((r) => r.user_id === profile.id).length,
      drafts: mine.filter((o) => o.status === "draft").length,
      queued: mine.filter((o) => o.status === "scheduled").length,
      sent: mine.filter((o) => o.status === "sent").length,
      failed: mine.filter((o) => o.status === "failed").length,
      nextSend: nextSend?.toISOString() ?? null,
      lastSent,
    };
  });
}

/**
 * Emails waiting to go, and the latest that went or failed. Shows companies and
 * roles, not the recipients' names or addresses.
 */
export async function emailQueue() {
  const admin = createAdminClient();
  const select = "id, user_id, kind, status, scheduled_for, sent_at, updated_at, error, locked_at, contacts(title, companies(name))";
  const [queued, recent, profiles, settings, emails] = await Promise.all([
    admin.from("outreach").select(select).eq("status", "scheduled").order("scheduled_for", { ascending: true }).limit(200).then((r) => check(r, "queued emails")),
    admin.from("outreach").select(select).in("status", ["sent", "failed"]).order("updated_at", { ascending: false }).limit(50).then((r) => check(r, "recent emails")),
    admin.from("profiles").select("id, full_name, timezone").then((r) => check(r, "profiles")),
    admin.from("settings").select("user_id, outreach").then((r) => check(r, "settings")),
    accountEmails(),
  ]);
  const profileBy = new Map(profiles.map((p) => [p.id, p]));
  const settingsBy = new Map(settings.map((s) => [s.user_id, s.outreach]));
  const now = new Date();

  const describe = (row: (typeof queued)[number]) => {
    const profile = profileBy.get(row.user_id);
    const outreachSettings = parseSection("outreach", settingsBy.get(row.user_id));
    return {
      id: row.id,
      user: profile?.full_name || emails.get(row.user_id)?.email || "Unknown",
      kind: row.kind,
      status: row.status,
      company: row.contacts?.companies?.name ?? "–",
      role: row.contacts?.title ?? "",
      scheduledFor: row.scheduled_for,
      sentAt: row.sent_at,
      updatedAt: row.updated_at,
      error: row.error,
      sending: Boolean(row.locked_at),
      timezone: profile?.timezone ?? "Asia/Kolkata",
      window: `${outreachSettings.windowStart}–${outreachSettings.windowEnd}${outreachSettings.weekdaysOnly ? ", weekdays" : ""}`,
      earliest:
        row.status === "scheduled"
          ? (earliestSend(row.scheduled_for, now, {
              timezone: profile?.timezone ?? "Asia/Kolkata",
              windowStart: outreachSettings.windowStart,
              windowEnd: outreachSettings.windowEnd,
              weekdaysOnly: outreachSettings.weekdaysOnly,
            })?.toISOString() ?? null)
          : null,
    };
  };
  return { queued: queued.map(describe), recent: recent.map(describe) };
}
