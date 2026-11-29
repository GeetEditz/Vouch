"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/lib/result";
import { requireUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const id = z.guid();

function done(): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Approving queues an email for the sender. Only the server may set a send time,
 * so this uses the admin client, scoped to the signed-in user. The database still
 * refuses unverified and suppressed recipients.
 */
export async function approveDrafts(ids: string[]): Promise<ActionResult<{ approved: number }>> {
  const parsed = z.array(id).min(1).max(100).safeParse(ids);
  if (!parsed.success) return { ok: false, error: "Nothing to approve." };

  const user = await requireUser();
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const runs = new Set<string>();
  let approved = 0;

  // One at a time, so a single refused recipient doesn't block the rest.
  for (const outreachId of parsed.data) {
    const { data } = await admin
      .from("outreach")
      .update({ status: "scheduled", scheduled_for: now })
      .eq("id", outreachId)
      .eq("user_id", user.id)
      .eq("status", "draft")
      .select("run_id")
      .maybeSingle();
    if (data) {
      approved++;
      if (data.run_id) runs.add(data.run_id);
    }
  }

  if (runs.size) {
    await admin
      .from("runs")
      .update({ status: "sending" })
      .eq("user_id", user.id)
      .eq("status", "awaiting_approval")
      .in("id", [...runs]);
  }
  revalidatePath("/", "layout");
  if (!approved) return { ok: false, error: "Those drafts can no longer be sent." };
  return { ok: true, data: { approved } };
}

export async function approveAllDrafts(): Promise<ActionResult<{ approved: number }>> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase.from("outreach").select("id").eq("status", "draft").limit(100);
  if (error || !data.length) return { ok: false, error: "There are no drafts to approve." };
  return approveDrafts(data.map((row) => row.id));
}

const draft = z.object({
  id,
  subject: z.string().trim().min(1, "Add a subject").max(200),
  body: z.string().trim().min(1, "The email can't be empty").max(5000),
});

export async function updateDraft(input: z.input<typeof draft>): Promise<ActionResult> {
  const parsed = draft.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the draft." };

  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("outreach")
    .update({ subject: parsed.data.subject, body: parsed.data.body })
    .eq("id", parsed.data.id)
    .select("id");
  if (error || !data.length) return { ok: false, error: "That email can no longer be edited." };
  return done();
}

export async function cancelEmail(outreachId: string): Promise<ActionResult> {
  const parsed = id.safeParse(outreachId);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("outreach")
    .update({ status: "cancelled" })
    .eq("id", parsed.data)
    .select("id");
  if (error || !data.length) return { ok: false, error: "That email can no longer be cancelled." };
  return done();
}

const outcome = z.object({ runId: id, outcome: z.enum(["got_referral", "not_interested"]).nullable() });

export async function setRunOutcome(input: z.input<typeof outcome>): Promise<ActionResult> {
  const parsed = outcome.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("runs")
    .update({ outcome: parsed.data.outcome })
    .eq("id", parsed.data.runId)
    .select("id");
  if (error || !data.length) return { ok: false, error: "Couldn't save. Try again." };
  return done();
}

export async function dismissAutoReply(actionId: string): Promise<ActionResult> {
  const parsed = id.safeParse(actionId);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("auto_reply_actions")
    .update({ status: "skipped" })
    .eq("id", parsed.data)
    .select("id");
  if (error || !data.length) return { ok: false, error: "That reply is already handled." };
  return done();
}
