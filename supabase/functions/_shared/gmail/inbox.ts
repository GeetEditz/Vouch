/**
 * What happens when a reply lands in a thread Vouch started. Reading only: nothing
 * here sends mail. Stop, bounce and cooldown effects are applied in the database.
 */
import { classify, ownWords, type Classification } from "../../../../lib/rules/classify.ts";
import type { ThreadMessage } from "./read.ts";

export type SentThread = {
  userId: string;
  runId: string;
  threadId: string;
  contactId: string;
  /** The address Vouch wrote to. */
  contactEmail: string;
  contactName: string;
  companyId: string;
  companyName: string;
  companyDomain: string | null;
};

export type InboxStore = {
  known(messageIds: string[]): Promise<Set<string>>;
  /** false when it was already there. */
  save(
    thread: SentThread,
    message: ThreadMessage,
    seen: Classification,
    body: string,
  ): Promise<string | null>;
  bounced(thread: SentThread): Promise<void>;
  pauseCompany(thread: SentThread, days: number): Promise<void>;
  replied(thread: SentThread): Promise<void>;
  /** Drafts an auto-reply when there is something to answer. */
  answer(thread: SentThread, inboundId: string, message: ThreadMessage, seen: Classification): Promise<void>;
  todo(thread: SentThread, inboundId: string, reason: string, link: string | null, title: string): Promise<void>;
  notify(userId: string, type: "reply_received" | "needs_you", title: string, body: string): Promise<void>;
};

export const COOLDOWN_DAYS = 30;
const MAX_STORED = 5000;

const TODO_TITLES = { apply: "Apply using the link", assessment: "Complete the assessment", look: "Look at what they sent" } as const;

export async function handleReply(thread: SentThread, message: ThreadMessage, store: InboxStore, now: Date): Promise<Classification | null> {
  const seen = classify(
    {
      from: message.from,
      subject: message.subject,
      text: message.text,
      html: message.html,
      attachments: message.attachments,
      autoSubmitted: message.autoSubmitted,
    },
    { contactEmail: thread.contactEmail, companyDomain: thread.companyDomain },
    now,
  );

  const body = ownWords(message.text || "").slice(0, MAX_STORED);
  const inboundId = await store.save(thread, message, seen, body);
  if (!inboundId) return null;

  const who = thread.contactName || message.from;
  const at = thread.companyName;

  switch (seen.kind) {
    case "bounce":
      await store.bounced(thread);
      await store.notify(thread.userId, "needs_you", `Email to ${at} bounced`, `${thread.contactEmail} doesn’t accept mail. It won’t be used again.`);
      return seen;
    case "out_of_office":
    case "ignore":
      return seen;
    case "suspicious":
      await store.notify(thread.userId, "needs_you", `Possible scam from ${message.from}`, `This reply ${seen.scamReasons.join(", and ")}. Don’t send money, ID numbers or codes.`);
      return seen;
    default:
      break;
  }

  await store.replied(thread);
  if (seen.sentiment === "negative") await store.pauseCompany(thread, COOLDOWN_DAYS);
  if (seen.todo) await store.todo(thread, inboundId, seen.todo.reason, seen.todo.link, `${TODO_TITLES[seen.todo.reason]} for ${at}`);

  if (seen.sentiment === "stop") {
    await store.notify(thread.userId, "reply_received", `${who} asked you to stop`, "They won’t be emailed again.");
  } else if (seen.needsYou) {
    await store.notify(thread.userId, "needs_you", `${who} at ${at} needs your reply`, "Open Activity to read it.");
  } else {
    const mood = seen.sentiment === "positive" ? "good news" : seen.sentiment === "negative" ? "a no" : "a reply";
    await store.notify(thread.userId, "reply_received", `${who} at ${at} sent ${mood}`, "Open Activity to read it.");
  }
  // Stop and "no" are never answered; the writer refuses them as well.
  if (seen.sentiment !== "stop" && seen.sentiment !== "negative") await store.answer(thread, inboundId, message, seen);
  return seen;
}

/** New messages from other people, oldest first. */
export async function syncThread(thread: SentThread, messages: ThreadMessage[], store: InboxStore, now: Date): Promise<number> {
  const theirs = messages.filter((m) => !m.mine).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  if (!theirs.length) return 0;
  const known = await store.known(theirs.map((m) => m.id));
  let handled = 0;
  for (const message of theirs) {
    if (known.has(message.id)) continue;
    if (await handleReply(thread, message, store, now)) handled++;
  }
  return handled;
}
