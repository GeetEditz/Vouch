// Reads replies in the threads Vouch started and drafts answers. It only reads
// Gmail: a due answer is queued for the sender, and only while sending is on.
// It also notices when Gmail access has expired, so the user can reconnect.
// deno-lint-ignore-file
import { createClient } from "npm:@supabase/supabase-js@2";

import { workerTracker } from "../_shared/analytics.ts";
import { parseSection } from "../../../lib/settings.ts";
import { draftAnswer, releaseAnswer } from "../_shared/gmail/answer.ts";
import { accessToken, getThread, GmailError } from "../_shared/gmail/api.ts";
import { decryptToken } from "../_shared/gmail/crypto.ts";
import { syncThread, type InboxStore, type SentThread } from "../_shared/gmail/inbox.ts";
import { parseMessage, type ThreadMessage } from "../_shared/gmail/read.ts";

const BUDGET_MS = 90_000;
/** Replies later than this are not looked for. */
const THREAD_DAYS = 45;
const THREADS_PER_USER = 60;

Deno.serve(async (request: Request) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || request.headers.get("x-cron-secret") !== secret) {
    return new Response("Unauthorized", { status: 401 });
  }
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  const key = Deno.env.get("TOKEN_ENCRYPTION_KEY");
  if (!clientId || !clientSecret || !key) return Response.json({ inbox: "not configured" });

  const track = workerTracker((name) => Deno.env.get(name));
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const check = (result: { data: any; error: { message: string } | null }): any => {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };
  const startedAt = Date.now();
  const now = new Date();
  const sendingOn = Deno.env.get("SENDING_ENABLED") === "true";
  /** The thread being synced, for "have you answered it yourself?". */
  let current: { messages: ThreadMessage[]; connectedAt: string; subject: string; sentAt: string } = { messages: [], connectedAt: "", subject: "", sentAt: "" };
  const wroteAfter = (at: string, mine: boolean) => current.messages.some((m) => m.mine === mine && m.receivedAt > at);

  async function jobOf(runId: string) {
    const run = check(await db.from("runs").select("jobs(title, url, closed_at, expires_at)").eq("id", runId).single());
    const job = run.jobs;
    return { title: job.title ?? "", url: job.url ?? "", closed: Boolean(job.closed_at) || (job.expires_at && Date.parse(job.expires_at) < now.getTime()) };
  }

  async function actionsIn(thread: SentThread): Promise<any[]> {
    return check(
      await db
        .from("auto_reply_actions")
        .select("id, status, categories, draft_body, send_after, in_reply_to, attach_resume, reasons, inbound_messages!inner(gmail_thread_id, received_at)")
        .eq("user_id", thread.userId)
        .eq("inbound_messages.gmail_thread_id", thread.threadId),
    ) ?? [];
  }

  /** Queues answers whose delay has passed, unless something changed. */
  async function release(thread: SentThread) {
    const due = (await actionsIn(thread)).filter((a) => a.status === "pending" && Date.parse(a.send_after) <= now.getTime());
    for (const action of due) {
      const at = new Date(action.inbound_messages.received_at).toISOString();
      const decision = releaseAnswer({ sendingOn, userReplied: wroteAfter(at, true), jobClosed: Boolean((await jobOf(thread.runId)).closed), newerMessage: wroteAfter(at, false) });
      if (decision.action === "skip") {
        check(await db.from("auto_reply_actions").update({ status: "skipped" }).eq("id", action.id));
      } else if (decision.action === "hold") {
        check(await db.from("auto_reply_actions").update({ status: "needs_user", reasons: [...action.reasons, decision.reason] }).eq("id", action.id));
        check(await db.from("notifications").insert({ user_id: thread.userId, type: "needs_you", title: `A reply to ${thread.companyName} is waiting`, body: `Not sent because ${decision.reason}.`, link: "/activity" }));
      } else {
        // Claimed first, so a repeat can't queue the same answer twice.
        const claimed = check(await db.from("auto_reply_actions").update({ status: "sent" }).eq("id", action.id).eq("status", "pending").select("id"));
        if (!claimed?.length) continue;
        const queued = check(
          await db
            .from("outreach")
            .insert({ user_id: thread.userId, run_id: thread.runId, contact_id: thread.contactId, to_email: thread.contactEmail, kind: "auto_reply", subject: `Re: ${current.subject.replace(/^(re:\s*)+/i, "")}`, body: action.draft_body, status: "scheduled", scheduled_for: now.toISOString(), gmail_thread_id: thread.threadId, in_reply_to: action.in_reply_to, attach_resume: action.attach_resume })
            .select("id")
            .single(),
        );
        check(await db.from("auto_reply_actions").update({ outreach_id: queued.id }).eq("id", action.id));
      }
    }
  }

  const store: InboxStore = {
    async known(ids) {
      const rows = check(await db.from("inbound_messages").select("gmail_message_id").in("gmail_message_id", ids)) ?? [];
      return new Set(rows.map((r: any) => r.gmail_message_id));
    },
    async save(thread, message, seen, body) {
      const result = await db
        .from("inbound_messages")
        .insert({
          user_id: thread.userId,
          gmail_thread_id: thread.threadId,
          gmail_message_id: message.id,
          from_email: message.from,
          received_at: message.receivedAt,
          snippet: body.slice(0, 200),
          body,
          classification: seen,
          sentiment: seen.sentiment,
          kind: seen.kind,
        })
        .select("id")
        .single();
      // Another run got there first.
      if (result.error?.code === "23505") return null;
      const saved = check(result).id;
      track(thread.userId, "reply_received", { sentiment: seen.sentiment, categories: seen.categories, kind: seen.kind, engine: "rules", hours_since_sent: current.sentAt ? Math.round((Date.parse(message.receivedAt) - Date.parse(current.sentAt)) / 3_600_000) : null });
      if (seen.sentiment === "stop") track(thread.userId, "stop_received", {});
      if (seen.kind === "suspicious") track(thread.userId, "suspicious_reply_flagged", {});
      return saved;
    },
    async bounced(thread) {
      track(thread.userId, "email_bounced", {});
      // Only the address we wrote to: a forged bounce can't suppress anyone else.
      check(await db.from("suppression_list").upsert({ email: thread.contactEmail, reason: "bounced" }, { onConflict: "email", ignoreDuplicates: true }));
      check(await db.from("contacts").update({ email_status: "invalid" }).eq("email", thread.contactEmail));
    },
    async pauseCompany(thread, days) {
      const until = new Date(now.getTime() + days * 86_400_000).toISOString();
      check(await db.from("company_cooldowns").upsert({ user_id: thread.userId, company_id: thread.companyId, until, said_by: thread.contactName }, { onConflict: "user_id,company_id" }));
    },
    async replied(thread) {
      check(await db.from("runs").update({ status: "replied" }).eq("id", thread.runId).neq("status", "replied"));
      check(await db.from("run_events").insert({ run_id: thread.runId, user_id: thread.userId, type: "replied", message: `${thread.contactName || thread.contactEmail} replied.` }));
    },
    async answer(thread, inboundId, message, seen) {
      const [settings, profile, resume, job, before] = await Promise.all([
        db.from("settings").select("auto_reply").eq("user_id", thread.userId).maybeSingle(),
        db.from("profiles").select("full_name, talent").eq("id", thread.userId).single(),
        db.from("resumes").select("id").eq("user_id", thread.userId).eq("is_active", true).limit(1),
        jobOf(thread.runId),
        actionsIn(thread),
      ]);
      const person = check(profile);
      const talent = person.talent ?? {};
      const written = before.filter((a) => a.status === "sent" || a.status === "pending");
      const answer = draftAnswer(
        {
          classification: seen,
          settings: parseSection("auto_reply", check(settings)?.auto_reply),
          values: {
            myName: person.full_name,
            contactName: thread.contactName,
            companyName: thread.companyName,
            jobTitle: job.title,
            jobLink: job.url,
            currentCtc: talent.currentCtc ?? "",
            expectedCtc: talent.expectedCtc ?? "",
            noticePeriod: talent.noticePeriod ?? "",
            currentLocation: talent.currentLocation ?? "",
            openToRelocation: talent.openToRelocation === true,
            phone: talent.phone ?? "",
            availability: talent.availability ?? "",
          },
          answered: written.flatMap((a) => a.categories),
          repliesSoFar: written.length,
          userReplied: wroteAfter(message.receivedAt, true),
          resumeAvailable: Boolean(check(resume)?.length),
          jobClosed: Boolean(job.closed),
          connectedAt: current.connectedAt,
          receivedAt: message.receivedAt,
        },
        now,
      );
      if (!answer) return;
      if (answer.status === "needs_user") track(thread.userId, "needs_you_created", { reason: "auto_reply_held" });
      const result = await db.from("auto_reply_actions").insert({
        user_id: thread.userId,
        inbound_id: inboundId,
        categories: answer.categories,
        draft_body: answer.body || null,
        confidence: answer.confidence,
        status: answer.status,
        send_after: answer.sendAfter,
        reasons: answer.reasons,
        attach_resume: answer.attachResume,
        in_reply_to: message.messageId || null,
      });
      if (result.error && result.error.code !== "23505") throw new Error(result.error.message);
    },
    async todo(thread, inboundId, reason, link, title) {
      track(thread.userId, "todo_created", { type: reason });
      const safe = link && /^https?:\/\//i.test(link) ? link : null;
      check(await db.from("todos").upsert({ user_id: thread.userId, run_id: thread.runId, inbound_id: inboundId, reason, title, link: safe }, { onConflict: "inbound_id", ignoreDuplicates: true }));
    },
    async notify(userId, type, title, body) {
      if (type === "needs_you") track(userId, "needs_you_created", { reason: "reply" });
      check(await db.from("notifications").insert({ user_id: userId, type, title, body, link: "/activity" }));
    },
  };

  const accounts: any[] = check(await db.from("connected_accounts").select("user_id, email, refresh_token_encrypted, connected_at").eq("provider", "google").eq("status", "active")) ?? [];
  let handled = 0;
  let expired = 0;
  for (const account of accounts) {
    if (Date.now() - startedAt > BUDGET_MS) break;
    try {
      // Asked for even with no threads, so a lapsed connection is noticed.
      const token = await accessToken({ clientId, clientSecret }, await decryptToken(account.refresh_token_encrypted, key, account.user_id));
      const since = new Date(now.getTime() - THREAD_DAYS * 86_400_000).toISOString();
      const sent: any[] = check(
        await db
          .from("outreach")
          .select("run_id, contact_id, subject, sent_at, gmail_thread_id, to_email, contacts(full_name, company_id, companies(name, domain))")
          .eq("user_id", account.user_id)
          .eq("kind", "referral")
          .eq("status", "sent")
          .not("gmail_thread_id", "is", null)
          .gte("sent_at", since)
          .order("sent_at", { ascending: false })
          .limit(THREADS_PER_USER),
      ) ?? [];
      for (const row of sent) {
        if (Date.now() - startedAt > BUDGET_MS) break;
        const thread: SentThread = {
          userId: account.user_id,
          runId: row.run_id,
          threadId: row.gmail_thread_id,
          contactId: row.contact_id,
          contactEmail: row.to_email,
          contactName: row.contacts?.full_name ?? "",
          companyId: row.contacts?.company_id,
          companyName: row.contacts?.companies?.name ?? "the company",
          companyDomain: row.contacts?.companies?.domain ?? null,
        };
        const raw = await getThread(token, thread.threadId);
        const messages = raw.map((m) => parseMessage(m, account.email)).filter((m) => m !== null);
        current = { messages, connectedAt: account.connected_at, subject: row.subject, sentAt: row.sent_at };
        handled += await syncThread(thread, messages, store, now);
        await release(thread);
      }
    } catch (cause) {
      if (cause instanceof GmailError && cause.kind === "auth") {
        expired++;
        track(account.user_id, "gmail_token_expired", {});
        check(await db.from("connected_accounts").update({ status: "expired" }).eq("user_id", account.user_id).eq("provider", "google"));
        check(await db.from("notifications").insert({ user_id: account.user_id, type: "gmail_expired", title: "Reconnect Gmail", body: "Vouch can’t read replies until you reconnect.", link: "/configure?tab=accounts" }));
      } else {
        console.log(JSON.stringify({ fn: "sync-inbox", user: account.user_id, error: cause instanceof Error ? cause.message : "unknown" }));
      }
    }
  }
  console.log(JSON.stringify({ fn: "sync-inbox", accounts: accounts.length, handled, expired }));
  return Response.json({ accounts: accounts.length, handled, expired });
});
