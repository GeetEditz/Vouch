import { formatInTimeZone } from "date-fns-tz";

import type { PlanId } from "@/lib/plans";

export type OutreachMode = "review" | "auto";

/** Days, counting the day of connection, during which a mailbox is warming up. */
export const WARMUP_DAYS = 7;

/** Calendar days in the user's timezone, matching effective_email_cap() in the database. */
export function isWarmingUp(connectedAt: string, timezone: string, now: Date = new Date()): boolean {
  const day = (value: string | Date) => Date.parse(formatInTimeZone(value, timezone, "yyyy-MM-dd"));
  return (day(now) - day(connectedAt)) / 86_400_000 < WARMUP_DAYS;
}

type Context = {
  plan: PlanId;
  /** null when Gmail has never been connected. */
  gmailConnectedAt: string | null;
  timezone: string;
  now?: Date;
};

/**
 * Review first on the trial and while a mailbox is new; paid accounts past
 * warm-up send automatically. With no mailbox yet, it will be new when added.
 */
export function defaultOutreachMode({ plan, gmailConnectedAt, timezone, now }: Context): {
  mode: OutreachMode;
  reason: string;
} {
  if (plan === "trial") return { mode: "review", reason: "you’re on the Trial plan" };
  if (!gmailConnectedAt) return { mode: "review", reason: "Gmail isn’t connected yet" };
  if (isWarmingUp(gmailConnectedAt, timezone, now)) {
    return { mode: "review", reason: "your Gmail connection is less than 7 days old" };
  }
  return { mode: "auto", reason: "your plan is paid and your Gmail has warmed up" };
}

/** The user's own choice always wins. */
export function resolveOutreachMode(chosen: OutreachMode | undefined, context: Context): OutreachMode {
  return chosen ?? defaultOutreachMode(context).mode;
}
