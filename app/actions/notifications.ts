"use server";

import { revalidatePath } from "next/cache";

import { authorise } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/result";
import { createClient } from "@/lib/supabase/server";

export async function markAllNotificationsRead(): Promise<ActionResult> {
  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const supabase = await createClient();
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  if (error) return { ok: false, error: "Couldn’t mark notifications as read." };

  revalidatePath("/", "layout");
  return { ok: true };
}
