import "server-only";

import { getProfile, getShellData } from "@/lib/data/shell";
import { readJson, talentSchema } from "@/lib/profile";
import { parseSection } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

import { experienceBucket, type PersonProps } from "./events";

/** The signed-in person's properties. Only the fields PersonProps allows. */
export async function personProps(): Promise<Partial<PersonProps>> {
  const [profile, shell] = await Promise.all([getProfile(), getShellData()]);
  const supabase = await createClient();
  const [settings, gmail] = await Promise.all([
    supabase.from("settings").select("autopilot, outreach, intelligence").eq("user_id", profile.id).maybeSingle(),
    supabase.from("connected_accounts").select("status").eq("provider", "google").maybeSingle(),
  ]);
  const autopilot = parseSection("autopilot", settings.data?.autopilot);
  return {
    plan: profile.plan,
    plan_status: shell.plan.expired ? "expired" : profile.plan === "trial" ? "trial" : "active",
    signup_date: profile.created_at.slice(0, 10),
    onboarding_completed: profile.onboarded,
    gmail_connected: gmail.data?.status === "active",
    autopilot_on: autopilot.mode === "autopilot" && !profile.autopilot_paused,
    outreach_mode: parseSection("outreach", settings.data?.outreach).mode ?? "default",
    intelligence_mode: parseSection("intelligence", settings.data?.intelligence).mode === "ai" ? "ai" : "rules",
    target_roles: autopilot.targetRoles,
    experience_bucket: experienceBucket(profile.experience_years),
    city: readJson(talentSchema, profile.talent).currentLocation,
  };
}
