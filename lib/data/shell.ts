import "server-only";

import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { cache } from "react";

import { serverEnv } from "@/lib/env.server";
import { resolvePlan } from "@/lib/plans";
import { requireUser } from "@/lib/session";
import { parseSection } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const getProfile = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (error) throw new Error("Couldn’t load your profile.");
  return { ...data, email: user.email };
});

/** Everything the sidebar and top bar need. */
export const getShellData = cache(async () => {
  const profile = await getProfile();
  const supabase = await createClient();
  const today = formatInTimeZone(new Date(), profile.timezone, "yyyy-MM-dd");

  const startOfDay = fromZonedTime(`${today}T00:00:00`, profile.timezone).toISOString();

  const [usage, settings, notifications, unread, todaysRuns] = await Promise.all([
    supabase
      .from("usage_daily")
      .select("runs_used")
      .eq("user_id", profile.id)
      .eq("day", today)
      .maybeSingle(),
    supabase.from("settings").select("autopilot").eq("user_id", profile.id).maybeSingle(),
    supabase
      .from("notifications")
      .select("id, type, title, body, link, read_at, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    supabase
      .from("runs")
      .select("id, status, trigger, jobs(title, companies(name))")
      .gte("created_at", startOfDay)
      .order("created_at", { ascending: false })
      .limit(15),
  ]);

  const { plan, expired, limits } = resolvePlan(profile.plan, profile.plan_expires_at);

  return {
    user: {
      id: profile.id,
      email: profile.email,
      name: profile.full_name || profile.email.split("@")[0] || "You",
      headline: profile.headline,
      isAdmin: serverEnv.adminEmails.includes(profile.email.toLowerCase()),
    },
    plan: { name: plan.name, expired },
    runs: {
      used: usage.data?.runs_used ?? 0,
      limit: limits.runsPerDay,
      today: todaysRuns.data ?? [],
      timezone: profile.timezone,
    },
    autopilot: {
      mode: parseSection("autopilot", settings.data?.autopilot).mode,
      paused: profile.autopilot_paused,
      pauseReason: profile.autopilot_pause_reason,
    },
    notifications: notifications.data ?? [],
    unreadCount: unread.count ?? 0,
  };
});

export type ShellData = Awaited<ReturnType<typeof getShellData>>;
