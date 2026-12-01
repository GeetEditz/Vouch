/**
 * Sends one claimed email, or says why not. Every doubt ends in "don't send":
 * outside the window, job closed or unconfirmed, cap reached, access lost.
 */
import { beforeSend, type LiveStore, type Verify } from "../jobs/live.ts";
import type { VerifiableJob } from "../jobs/verify.ts";
import { GmailError } from "./api.ts";
import { buildMime, toRaw, type Attachment } from "./mime.ts";
import { mayLeave, type SendRules } from "./window.ts";

export type OutboxEmail = {
  id: string;
  userId: string;
  runId: string;
  kind: "referral" | "followup" | "auto_reply";
  to: string;
  subject: string;
  body: string;
  threadId: string | null;
  inReplyTo: string | null;
  scheduledFor?: string | null;
  /** Set on auto-replies that answer a request for the resume. */
  attachResume?: boolean;
  from: { name: string; email: string };
  rules: SendRules;
  dailyCap: number;
  lastSentAt: string | null;
  job: VerifiableJob;
  jobVerifiedAt: string | null;
};

export type OutboxStore = LiveStore & {
  /** Puts the email back to be tried later. */
  release(emailId: string): Promise<void>;
  /** Counts one send against today's cap; false when none are left or sending is paused. */
  reserve(userId: string, cap: number): Promise<boolean>;
  attachment(email: OutboxEmail): Promise<Attachment | undefined>;
  sent(email: OutboxEmail, ids: { messageId: string; threadId: string }): Promise<void>;
  failed(email: OutboxEmail, reason: string): Promise<void>;
  cancelRun(runId: string): Promise<void>;
  expireAccount(userId: string): Promise<void>;
  pauseSending(userId: string, reason: string): Promise<void>;
};

export type Mailer = {
  /** An access token for this user's mailbox. */
  token(userId: string): Promise<string>;
  send(token: string, raw: string, threadId: string | null): Promise<{ messageId: string; threadId: string }>;
};

export type Outcome = "sent" | "waiting" | "cancelled" | "failed";

export async function sendOne(email: OutboxEmail, store: OutboxStore, mailer: Mailer, verify: Verify, now: Date): Promise<Outcome> {
  const wait = async (): Promise<Outcome> => {
    await store.release(email.id);
    return "waiting";
  };

  // An answer that has waited a day is out of date, whatever held it up.
  if (email.kind === "auto_reply" && email.scheduledFor && now.getTime() - Date.parse(email.scheduledFor) > 86_400_000) {
    await store.failed(email, "This reply waited more than a day, so it wasn’t sent.");
    return "failed";
  }

  // A follow-up held up for a week would arrive out of nowhere.
  if (email.kind === "followup" && email.scheduledFor && now.getTime() - Date.parse(email.scheduledFor) > 7 * 86_400_000) {
    await store.failed(email, "This follow-up waited more than a week, so it wasn’t sent.");
    return "failed";
  }

  if (!mayLeave(now, email.rules, email.lastSentAt, email.id)) return wait();

  // A referral is about an opening, so the opening must still be there.
  if (email.kind !== "auto_reply") {
    const decision = await beforeSend({ runId: email.runId, job: email.job, verifiedAt: email.jobVerifiedAt }, now, verify, store);
    if (decision === "cancelled") return "cancelled";
    if (decision === "wait") return wait();
  }

  // Get access before counting the send, so a broken connection costs nothing.
  let token: string;
  try {
    token = await mailer.token(email.userId);
  } catch (error) {
    if (error instanceof GmailError && error.kind === "auth") await store.expireAccount(email.userId);
    return wait();
  }

  let raw: string;
  try {
    raw = toRaw(
      buildMime({
        from: email.from,
        to: email.to,
        subject: email.subject,
        body: email.body,
        inReplyTo: email.inReplyTo ?? undefined,
        attachment: await store.attachment(email),
      }),
    );
  } catch (error) {
    await store.failed(email, error instanceof Error ? error.message : "The email could not be prepared");
    return "failed";
  }

  if (!(await store.reserve(email.userId, email.dailyCap))) return wait();

  try {
    await store.sent(email, await mailer.send(token, raw, email.threadId));
    return "sent";
  } catch (error) {
    const kind = error instanceof GmailError ? error.kind : "unknown";
    if (kind === "auth") {
      await store.expireAccount(email.userId);
      return wait();
    }
    if (kind === "limit") {
      await store.pauseSending(email.userId, `${(error as GmailError).message} Sending is paused.`);
      return wait();
    }
    // Rejected, or we can't tell whether it left: never send it again by itself.
    await store.failed(email, error instanceof GmailError ? error.message : "Delivery unknown. Check your Sent folder.");
    return "failed";
  }
}
