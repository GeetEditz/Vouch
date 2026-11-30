"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { refreshMatches } from "@/lib/matching/refresh";
import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { parseSection } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

const modeSchema = z.enum(["autopilot", "manual"]).optional();

/** Ends onboarding. Without a mode (skipping), settings are left as they are. */
export async function finishOnboarding(mode?: string): Promise<ActionResult> {
  const parsed = modeSchema.safeParse(mode);
  if (!parsed.success) return { ok: false, error: "Choose one of the two options." };
  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();

  if (parsed.data) {
    const { data } = await supabase.from("settings").select("autopilot").eq("user_id", user.id).single();
    const autopilot = { ...parseSection("autopilot", data?.autopilot), mode: parsed.data };
    const saved = await supabase.from("settings").update({ autopilot }).eq("user_id", user.id);
    if (saved.error) return { ok: false, error: "Couldn’t save. Try again." };
  }

  const { error } = await supabase.from("profiles").update({ onboarded: true }).eq("id", user.id);
  if (error) return { ok: false, error: "Couldn’t save. Try again." };
  await refreshMatches(user.id);
  redirect("/dashboard");
}
