/**
 * The evening summary by email, for people who asked for it. It goes from their
 * own Gmail to that same address and nowhere else, and is never retried.
 */
import { buildMime, toRaw } from "./mime.ts";

export type Summary = {
  notificationId: string;
  userId: string;
  /** The connected mailbox: both sender and recipient. */
  address: string;
  name: string;
  body: string;
  wanted: boolean;
};

export type SummaryStore = {
  /** Marks it as emailed before sending; false if another run already did. */
  claim(notificationId: string): Promise<boolean>;
};

export type SummaryMailer = {
  token(userId: string): Promise<string>;
  send(token: string, raw: string, threadId: null): Promise<unknown>;
};

export async function sendSummaries(summaries: Summary[], store: SummaryStore, mailer: SummaryMailer, appUrl: string): Promise<number> {
  let sent = 0;
  for (const summary of summaries) {
    // Claimed either way, so an unwanted one isn't looked at again.
    if (!(await store.claim(summary.notificationId)) || !summary.wanted) continue;
    try {
      const mime = buildMime({
        from: { name: "Vouch", email: summary.address },
        to: summary.address,
        subject: "Today in Vouch",
        body: `Hi ${summary.name.split(/\s+/)[0] || "there"},\n\n${summary.body}\n\n${appUrl}/dashboard\n\nYou asked for this summary. Turn it off in Configure, under Outreach Mode.`,
      });
      await mailer.send(await mailer.token(summary.userId), toRaw(mime), null);
      sent++;
    } catch {
      // A missed summary is not worth a duplicate.
    }
  }
  return sent;
}
