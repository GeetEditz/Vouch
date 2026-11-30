"use server";

import { revalidatePath } from "next/cache";

import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

/** Pause first, so nothing new is claimed while the queue is being cleared. */
export async function stopEverything(): Promise<ActionResult<{ cancelled: number }>> {
  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();

  const paused = await supabase
    .from("profiles")
    .update({ autopilot_paused: true, autopilot_pause_reason: "Stopped by you" })
    .eq("id", user.id);
  if (paused.error) return { ok: false, error: "Couldn’t stop the agent. Try again." };

  const [emails, replies] = await Promise.all([
    supabase
      .from("outreach")
      .update({ status: "cancelled" })
      .eq("user_id", user.id)
      .eq("status", "scheduled")
      .select("id"),
    supabase
      .from("auto_reply_actions")
      .update({ status: "skipped" })
      .eq("user_id", user.id)
      .eq("status", "pending"),
  ]);

  revalidatePath("/", "layout");
  if (emails.error || replies.error) {
    return {
      ok: false,
      error: "The agent is paused, but some scheduled emails weren’t cancelled. Try again.",
    };
  }
  return { ok: true, data: { cancelled: emails.data.length } };
}
