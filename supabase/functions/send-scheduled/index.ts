// Sends due, approved emails from each user's own Gmail. OFF unless the secret
// SENDING_ENABLED is exactly "true". Every doubt ends in not sending.
// deno-lint-ignore-file
import { createClient } from "npm:@supabase/supabase-js@2";

import { workerTracker } from "../_shared/analytics.ts";
import { accessToken, sendMessage } from "../_shared/gmail/api.ts";
import { decryptToken } from "../_shared/gmail/crypto.ts";
import { sendOne, type Mailer, type OutboxEmail, type OutboxStore } from "../_shared/gmail/send.ts";
import { createHttp } from "../_shared/ingest/http.ts";
import { pageViaHttp } from "../_shared/jobs/page.ts";
import { verifyJobLive } from "../_shared/jobs/verify.ts";

Deno.serve(async (request: Request) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || request.headers.get("x-cron-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (Deno.env.get("SENDING_ENABLED") !== "true") return Response.json({ sending: "off" });

  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  const key = Deno.env.get("TOKEN_ENCRYPTION_KEY");
  if (!clientId || !clientSecret || !key) return Response.json({ sending: "not configured" });

  const track = workerTracker((name) => Deno.env.get(name));
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const check = (result: { data: any; error: { message: string } | null }): any => {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };
  const appUrl = Deno.env.get("APP_URL") ?? "https://example.com";
  const http = createHttp({ userAgent: `VouchBot/1.0 (+${appUrl}/bot)`, timeoutMs: 8_000 });
  const page = pageViaHttp(http);
  const now = new Date();

  async function notify(userId: string, type: string, title: string, body: string) {
    check(await db.from("notifications").insert({ user_id: userId, type, title, body, link: "/activity" }));
  }
  const unlock = async (id: string) => check(await db.from("outreach").update({ locked_at: null }).eq("id", id).eq("status", "scheduled"));

  const store: OutboxStore = {
    release: async (id) => void (await unlock(id)),
    async reserve(userId, cap) {
      return check(await db.rpc("reserve_email_send", { uid: userId, cap })) === true;
    },
    async attachment(email) {
      if (email.kind === "referral") {
        const template = check(await db.from("templates").select("attach_resume").eq("user_id", email.userId).eq("kind", "referral").maybeSingle());
        if (template && !template.attach_resume) return undefined;
      } else if (!email.attachResume) {
        return undefined;
      }
      const resume = check(await db.from("resumes").select("storage_path, parsed").eq("user_id", email.userId).eq("is_active", true).maybeSingle());
      if (!resume) return undefined;
      const file = await db.storage.from("resumes").download(resume.storage_path);
      // An email promising a resume must not go without it.
      if (file.error) throw new Error("Your resume couldn’t be read to attach it");
      return { filename: resume.parsed?.fileName ?? "resume.pdf", contentType: "application/pdf", bytes: new Uint8Array(await file.data.arrayBuffer()) };
    },
    async sent(email, ids) {
      check(await db.from("outreach").update({ status: "sent", sent_at: new Date().toISOString(), gmail_message_id: ids.messageId, gmail_thread_id: ids.threadId, locked_at: null }).eq("id", email.id));
      track(email.userId, "email_sent", { kind: email.kind, followup_index: email.kind === "followup" ? 1 : 0 });
      if (email.kind === "auto_reply") track(email.userId, "auto_reply_sent", { categories: [] });
      check(await db.from("run_events").insert({ run_id: email.runId, user_id: email.userId, type: "sent", message: `Email sent to ${email.to}.` }));
      const left = check(await db.from("outreach").select("id").eq("run_id", email.runId).in("status", ["draft", "scheduled"]).limit(1));
      if (!left?.length) check(await db.from("runs").update({ status: "completed" }).eq("id", email.runId).eq("status", "sending"));
    },
    async failed(email, reason) {
      // Reasons can quote addresses, so only a code is recorded.
      track(email.userId, "email_send_failed", { error_code: /unknown|may or may not/i.test(reason) ? "unknown_delivery" : "rejected" });
      check(await db.from("outreach").update({ status: "failed", error: reason, locked_at: null }).eq("id", email.id));
      check(await db.from("run_events").insert({ run_id: email.runId, user_id: email.userId, type: "send_failed", message: `${email.to}: ${reason}` }));
      await notify(email.userId, "needs_you", "An email wasn’t sent", reason);
    },
    cancelRun: async (runId) => void check(await db.rpc("cancel_run_for_closed_job", { rid: runId })),
    async expireAccount(userId) {
      track(userId, "gmail_token_expired", {});
      check(await db.from("connected_accounts").update({ status: "expired" }).eq("user_id", userId).eq("provider", "google"));
      await notify(userId, "gmail_expired", "Reconnect Gmail", "Sending is on hold until you reconnect Gmail.");
    },
    async pauseSending(userId, reason) {
      check(await db.from("profiles").update({ autopilot_paused: true, autopilot_pause_reason: reason }).eq("id", userId));
      await notify(userId, "autopilot_paused", "Sending paused", reason);
    },
    markLive: async (jobId) => void check(await db.rpc("mark_job_live", { jid: jobId })),
    markClosed: async (jobId) => void check(await db.rpc("mark_job_closed", { jid: jobId })),
  };

  const mailer: Mailer = {
    async token(userId) {
      const account = check(await db.from("connected_accounts").select("refresh_token_encrypted").eq("user_id", userId).eq("provider", "google").single());
      return accessToken({ clientId, clientSecret }, await decryptToken(account.refresh_token_encrypted, key, userId));
    },
    send: (token, raw, threadId) => sendMessage(token, raw, threadId),
  };

  const claimed: any[] = check(await db.rpc("claim_outreach")) ?? [];
  const outcomes: Record<string, number> = {};
  for (const row of claimed) {
    try {
      const [profile, account, settings, run, last] = await Promise.all([
        db.from("profiles").select("full_name, timezone").eq("id", row.user_id).single(),
        db.from("connected_accounts").select("email").eq("user_id", row.user_id).eq("provider", "google").single(),
        db.from("settings").select("outreach").eq("user_id", row.user_id).maybeSingle(),
        db.from("runs").select("jobs(id, source, external_id, url, expires_at, is_demo, verified_at, boards(board, region, company_name))").eq("id", row.run_id).single(),
        db.from("outreach").select("sent_at").eq("user_id", row.user_id).not("sent_at", "is", null).order("sent_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      const person = check(profile);
      const rules = check(settings)?.outreach ?? {};
      const job = check(run).jobs;
      const email: OutboxEmail = {
        id: row.id,
        userId: row.user_id,
        runId: row.run_id,
        kind: row.kind,
        to: row.to_email,
        subject: row.subject,
        body: row.body,
        threadId: row.gmail_thread_id,
        inReplyTo: row.in_reply_to ?? null,
        scheduledFor: row.scheduled_for,
        attachResume: row.attach_resume ?? false,
        from: { name: person.full_name, email: check(account).email },
        rules: {
          timezone: person.timezone,
          windowStart: rules.windowStart ?? "09:00",
          windowEnd: rules.windowEnd ?? "19:00",
          weekdaysOnly: rules.weekdaysOnly ?? true,
        },
        dailyCap: rules.dailyEmailCap ?? 25,
        lastSentAt: check(last)?.sent_at ?? null,
        job: { id: job.id, source: job.source, externalId: job.external_id, url: job.url, board: job.boards ? { board: job.boards.board, region: job.boards.region, companyName: job.boards.company_name } : null, expiresAt: job.expires_at, isDemo: job.is_demo },
        jobVerifiedAt: job.verified_at,
      };
      const outcome = await sendOne(email, store, mailer, (target) => verifyJobLive(target, { http, page }), now);
      outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
    } catch (cause) {
      // Preparing failed before anything could be sent: put it back.
      await unlock(row.id).catch(() => undefined);
      console.log(JSON.stringify({ fn: "send-scheduled", email: row.id, error: cause instanceof Error ? cause.message : "unknown" }));
    }
  }
  console.log(JSON.stringify({ fn: "send-scheduled", claimed: claimed.length, ...outcomes }));
  return Response.json({ claimed: claimed.length, ...outcomes });
});
