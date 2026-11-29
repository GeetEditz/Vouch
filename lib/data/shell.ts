import "server-only";

import { formatInTimeZone } from "date-fns-tz";
import { cache } from "react";

import { resolvePlan } from "@/lib/plans";
import { requireUser } from "@/lib/session";
import { parseSection } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const getProfile = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (error) throw new Error("Couldn't load your profile.");
  return { ...data, email: user.email };
});

/** Everything the sidebar and top bar need. */
export const getShellData = cache(async () => {
  const profile = await getProfile();
  const supabase = await createClient();
  const today = formatInTimeZone(new Date(), profile.timezone, "yyyy-MM-dd");

  const [usage, settings, notifications, unread] = await Promise.all([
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
  ]);

  const { plan, expired, limits } = resolvePlan(profile.plan, profile.plan_expires_at);

  return {
    user: {
      id: profile.id,
      email: profile.email,
      name: profile.full_name || profile.email.split("@")[0] || "You",
      headline: profile.headline,
    },
    plan: { name: plan.name, expired },
    runs: { used: usage.data?.runs_used ?? 0, limit: limits.runsPerDay },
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
