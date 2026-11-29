"use server";

import { redirect } from "next/navigation";

import type { ActionResult } from "@/lib/result";
import { requireUser } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export async function finishOnboarding(): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ onboarded: true }).eq("id", user.id);
  if (error) return { ok: false, error: "Couldn't save. Try again." };
  redirect("/dashboard");
}
