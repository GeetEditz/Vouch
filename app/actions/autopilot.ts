"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { trackServer } from "@/lib/analytics/server";
import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

export async function setAutopilotPaused(paused: boolean): Promise<ActionResult> {
  const parsed = z.boolean().safeParse(paused);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      autopilot_paused: parsed.data,
      autopilot_pause_reason: parsed.data ? "Paused by you" : null,
    })
    .eq("id", user.id);
  if (error) return { ok: false, error: "Couldn’t update Autopilot. Try again." };

  trackServer(auth.user.id, "autopilot_toggled", { on: !paused });

  revalidatePath("/", "layout");
  return { ok: true };
}
