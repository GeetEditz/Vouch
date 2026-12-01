"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { trackServer } from "@/lib/analytics/server";
import { authorise } from "@/lib/rate-limit";
import { BOUNCE_WINDOW, tooManyBounces } from "@/lib/safety";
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

  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const mine = (ids: string[], values: { status: "scheduled"; scheduled_for?: string }) =>
    admin.from("outreach").update(values).in("id", ids).eq("user_id", user.id).eq("status", "draft");
  // A follow-up approved early still waits for its day.
  const approve = async (ids: string[]) => {
    const later = await mine(ids, { status: "scheduled" }).eq("kind", "followup").gt("scheduled_for", now).select("run_id");
    if (later.error) return later;
    const due = await mine(ids, { status: "scheduled", scheduled_for: now }).select("run_id");
    if (due.error) return due;
    return { ...due, data: [...later.data, ...due.data] };
  };

  // One statement normally. If the database refuses a recipient it rejects the
  // whole statement, so only then go one by one to approve the rest.
  const bulk = await approve(parsed.data);
  let rows = bulk.data ?? [];
  if (bulk.error) {
    const each = await Promise.all(parsed.data.map((outreachId) => approve([outreachId])));
    rows = each.flatMap((result) => result.data ?? []);
  }
  const approved = rows.length;
  const runs = new Set(rows.map((row) => row.run_id).filter((runId) => runId !== null));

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
  trackServer(user.id, "draft_approved", { count: approved });
  return { ok: true, data: { approved } };
}

export async function approveAllDrafts(): Promise<ActionResult<{ approved: number }>> {
  await requireUser();
  const supabase = await createClient();
  // approveDrafts applies the rate limit.
  // Follow-ups are left out: each needs a look at the inbox first.
  const { data, error } = await supabase.from("outreach").select("id").eq("status", "draft").neq("kind", "followup").limit(100);
  if (error || !data.length) return { ok: false, error: "There are no drafts to approve." };
  return approveDrafts(data.map((row) => row.id));
}

const draft = z.object({
  id,
  subject: z.string().trim().min(1, "Add a subject").max(200),
  body: z.string().trim().min(1, "The email can’t be empty").max(5000),
});

export async function updateDraft(input: z.input<typeof draft>): Promise<ActionResult> {
  const parsed = draft.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the draft." };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("outreach")
    .update({ subject: parsed.data.subject, body: parsed.data.body })
    .eq("id", parsed.data.id)
    .select("id");
  if (error || !data.length) return { ok: false, error: "That email can no longer be edited." };
  trackServer(auth.user.id, "draft_edited", {});
  return done();
}

export async function cancelEmail(outreachId: string): Promise<ActionResult> {
  const parsed = id.safeParse(outreachId);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const auth = await authorise();
  if (!auth.ok) return auth;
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

  const auth = await authorise();
  if (!auth.ok) return auth;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("runs")
    .update({ outcome: parsed.data.outcome })
    .eq("id", parsed.data.runId)
    .select("id");
  if (error || !data.length) return { ok: false, error: "Couldn’t save. Try again." };
  if (parsed.data.outcome === "got_referral") trackServer(auth.user.id, "referral_confirmed", {});
  return done();
}

const answer = z.object({ outreachId: id, answer: z.enum(["replied", "declined", "stop", "bounced"]) });
const PAUSE_DAYS = 30;

/**
 * Vouch can't read mail, so the user says what came back. The record goes where a
 * read reply would have, and the database applies the same rules: follow-ups at
 * that company are cancelled, and "stop" or a bounce blocks the address.
 */
export async function recordAnswer(input: z.input<typeof answer>): Promise<ActionResult> {
  const parsed = answer.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const admin = createAdminClient();
  const sent = await admin
    .from("outreach")
    .select("id, run_id, to_email, gmail_thread_id, contacts(full_name, company_id)")
    .eq("id", parsed.data.outreachId)
    .eq("user_id", user.id)
    .eq("status", "sent")
    .maybeSingle();
  const email = sent.data;
  if (!email?.gmail_thread_id) return { ok: false, error: "That email can’t be marked." };

  const what = parsed.data.answer;
  const recorded = await admin.from("inbound_messages").insert({
    user_id: user.id,
    gmail_thread_id: email.gmail_thread_id,
    gmail_message_id: `manual-${email.id}-${what}`,
    from_email: email.to_email,
    received_at: new Date().toISOString(),
    sentiment: what === "stop" ? "stop" : what === "declined" ? "negative" : "neutral",
    kind: what === "bounced" ? "bounce" : "reply",
    classification: { markedByUser: what },
  });
  if (recorded.error) {
    return { ok: false, error: recorded.error.code === "23505" ? "Already marked." : "Couldn’t save. Try again." };
  }

  if (what === "bounced") {
    await admin.from("suppression_list").upsert({ email: email.to_email, reason: "bounced" }, { onConflict: "email", ignoreDuplicates: true });
    await admin.from("outreach").update({ bounced_at: new Date().toISOString() }).eq("id", email.id);
    trackServer(user.id, "email_bounced", {});
    await pauseIfBouncing(admin, user.id);
  } else {
    if (email.run_id) await admin.from("runs").update({ status: "replied" }).eq("id", email.run_id).eq("user_id", user.id);
    if (what === "stop") trackServer(user.id, "stop_received", {});
    if (what === "declined" && email.contacts?.company_id) {
      const until = new Date(Date.now() + PAUSE_DAYS * 86_400_000).toISOString();
      await admin.from("company_cooldowns").upsert({ user_id: user.id, company_id: email.contacts.company_id, until, said_by: email.contacts.full_name }, { onConflict: "user_id,company_id" });
    }
  }
  return done();
}

/** Stops all sending until the user resumes, and says why. */
async function pauseIfBouncing(admin: ReturnType<typeof createAdminClient>, userId: string): Promise<void> {
  const recent = await admin
    .from("outreach")
    .select("bounced_at")
    .eq("user_id", userId)
    .not("sent_at", "is", null)
    .order("sent_at", { ascending: false })
    .limit(BOUNCE_WINDOW);
  if (!tooManyBounces((recent.data ?? []).map((row) => ({ bounced: row.bounced_at !== null })))) return;

  const reason = "Too many emails bounced. Sending is paused to protect your Gmail account.";
  const paused = await admin
    .from("profiles")
    .update({ autopilot_paused: true, autopilot_pause_reason: reason })
    .eq("id", userId)
    .eq("autopilot_paused", false)
    .select("id");
  // Only once: further bounces while paused add nothing.
  if (paused.data?.length) {
    await admin.from("notifications").insert({ user_id: userId, type: "autopilot_paused", title: "Sending paused", body: reason, link: "/activity" });
  }
}
