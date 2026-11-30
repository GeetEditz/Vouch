/** When an email may leave: the user's sending window and a pause between sends. */

export type SendRules = {
  timezone: string;
  /** "HH:MM" in the user's timezone. */
  windowStart: string;
  windowEnd: string;
  weekdaysOnly: boolean;
};

export const MIN_GAP_MINUTES = 2;
export const MAX_GAP_MINUTES = 6;

const minutes = (clock: string) => {
  const [h, m] = clock.split(":").map(Number);
  return h! * 60 + m!;
};

export function inWindow(now: Date, rules: SendRules): boolean {
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", { timeZone: rules.timezone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
        .formatToParts(now)
        .map((part) => [part.type, part.value]),
    );
  } catch {
    // An unknown timezone must never mean "send whenever".
    return false;
  }
  if (rules.weekdaysOnly && (parts.weekday === "Sat" || parts.weekday === "Sun")) return false;
  const at = Number(parts.hour) * 60 + Number(parts.minute);
  return at >= minutes(rules.windowStart) && at < minutes(rules.windowEnd);
}

/** A gap of 2–6 minutes that differs per email but is the same each time it's asked. */
export function gapMinutes(emailId: string): number {
  const seed = [...emailId].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return MIN_GAP_MINUTES + (seed % (MAX_GAP_MINUTES - MIN_GAP_MINUTES + 1));
}

export function mayLeave(now: Date, rules: SendRules, lastSentAt: string | null, emailId: string): boolean {
  if (!inWindow(now, rules)) return false;
  return !lastSentAt || now.getTime() - Date.parse(lastSentAt) >= gapMinutes(emailId) * 60_000;
}
