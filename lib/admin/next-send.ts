/**
 * When a queued email can actually leave: not before its scheduled time, and only
 * inside the owner's sending window. Gaps, caps and warm-up can push it later.
 */
import { inWindow, type SendRules } from "../../supabase/functions/_shared/gmail/window.ts";

const STEP_MS = 5 * 60_000;
/** A week and a day covers any window that opens at least once a week. */
const HORIZON_MS = 8 * 24 * 3_600_000;

export function earliestSend(scheduledFor: string | null, now: Date, rules: SendRules): Date | null {
  const from = new Date(Math.max(now.getTime(), scheduledFor ? Date.parse(scheduledFor) : 0));
  if (inWindow(from, rules)) return from;
  // Window edges are whole minutes, so step to the next five-minute mark first.
  let at = Math.ceil(from.getTime() / STEP_MS) * STEP_MS;
  for (const end = from.getTime() + HORIZON_MS; at <= end; at += STEP_MS) {
    const candidate = new Date(at);
    if (inWindow(candidate, rules)) {
      // Walk back to the exact minute the window opened.
      let exact = candidate;
      for (let back = at - 60_000; back > at - STEP_MS && inWindow(new Date(back), rules); back -= 60_000) exact = new Date(back);
      return exact.getTime() < from.getTime() ? from : exact;
    }
  }
  return null;
}
