"use server";

import { redirect } from "next/navigation";

import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

export async function finishOnboarding(): Promise<ActionResult> {
  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ onboarded: true }).eq("id", user.id);
  if (error) return { ok: false, error: "Couldn’t save. Try again." };
  redirect("/dashboard");
}
