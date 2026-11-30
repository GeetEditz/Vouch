"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { trackServer } from "@/lib/analytics/server";
import { authorise } from "@/lib/rate-limit";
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
  const approve = (ids: string[]) =>
    admin
      .from("outreach")
      .update({ status: "scheduled", scheduled_for: new Date().toISOString() })
      .in("id", ids)
      .eq("user_id", user.id)
      .eq("status", "draft")
      .select("run_id");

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
  const { data, error } = await supabase.from("outreach").select("id").eq("status", "draft").limit(100);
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

export async function dismissAutoReply(actionId: string): Promise<ActionResult> {
  const parsed = id.safeParse(actionId);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("auto_reply_actions")
    .update({ status: "skipped" })
    .eq("id", parsed.data)
    .select("id");
  if (error || !data.length) return { ok: false, error: "That reply is already handled." };
  trackServer(auth.user.id, "needs_you_resolved", { action: "dismissed" });
  return done();
}

/**
 * Approves a held auto-reply. Only the server may queue mail, so this uses the
 * admin client, scoped to the signed-in user; the database still refuses anything
 * outside a thread Vouch started.
 */
export async function approveAutoReply(actionId: string): Promise<ActionResult> {
  const parsed = id.safeParse(actionId);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const { user } = auth;
  const admin = createAdminClient();
  const gone = { ok: false, error: "That reply can no longer be sent." } as const;

  // Claimed first, so two clicks can't queue it twice.
  const claimed = await admin
    .from("auto_reply_actions")
    .update({ status: "sent" })
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .eq("status", "needs_user")
    .select("draft_body, in_reply_to, attach_resume, inbound_messages(gmail_thread_id)")
    .maybeSingle();
  const action = claimed.data;
  if (!action) return gone;
  const release = () => admin.from("auto_reply_actions").update({ status: "needs_user" }).eq("id", parsed.data);

  const thread = action.inbound_messages?.gmail_thread_id;
  const first = thread
    ? await admin
        .from("outreach")
        .select("run_id, contact_id, to_email, subject")
        .eq("user_id", user.id)
        .eq("gmail_thread_id", thread)
        .eq("kind", "referral")
        .eq("status", "sent")
        .maybeSingle()
    : null;
  if (!first?.data || !action.draft_body) {
    await release();
    return gone;
  }

  const queued = await admin
    .from("outreach")
    .insert({
      user_id: user.id,
      run_id: first.data.run_id,
      contact_id: first.data.contact_id,
      to_email: first.data.to_email,
      kind: "auto_reply",
      subject: `Re: ${first.data.subject.replace(/^(re:\s*)+/i, "")}`,
      body: action.draft_body,
      status: "scheduled",
      scheduled_for: new Date().toISOString(),
      gmail_thread_id: thread,
      in_reply_to: action.in_reply_to,
      attach_resume: action.attach_resume,
    })
    .select("id")
    .single();
  if (queued.error) {
    await release();
    return gone;
  }
  await admin.from("auto_reply_actions").update({ outreach_id: queued.data.id }).eq("id", parsed.data);
  trackServer(user.id, "needs_you_resolved", { action: "approved" });
  return done();
}

export async function finishTodo(todoId: string): Promise<ActionResult> {
  const parsed = id.safeParse(todoId);
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const auth = await authorise();
  if (!auth.ok) return auth;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("todos")
    .update({ done_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .select("id");
  if (error || !data.length) return { ok: false, error: "That is already done." };
  trackServer(auth.user.id, "todo_completed", {});
  return done();
}
