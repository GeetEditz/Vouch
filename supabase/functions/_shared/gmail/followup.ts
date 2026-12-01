/**
 * The follow-up that comes after an email that has just been sent. Created only
 * once something has really gone out, so nothing piles up while sending is off.
 * It is only drafted: Vouch cannot see replies, so the user approves each one.
 * The database cancels it when the user records an answer, and refuses it for
 * suppressed or unverified addresses.
 */
export type FollowUpRules = {
  enabled: boolean;
  afterDays: number;
  maxPerContact: number;
};

export type SentEmail = {
  kind: "referral" | "followup" | "auto_reply";
  /** 0 for the first referral, 1 or 2 for follow-ups. */
  followupIndex: number;
  sentAt: string;
};

export function nextFollowUp(sent: SentEmail, rules: FollowUpRules, planMax: number): { index: number; scheduledFor: string } | null {
  if (!rules.enabled || sent.kind === "auto_reply") return null;
  const index = sent.kind === "referral" ? 1 : sent.followupIndex + 1;
  // The table allows two at most, whatever the settings say.
  if (index > Math.min(rules.maxPerContact, planMax, 2)) return null;
  return { index, scheduledFor: new Date(Date.parse(sent.sentAt) + rules.afterDays * 86_400_000).toISOString() };
}
