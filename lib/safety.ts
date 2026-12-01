/**
 * Bounces damage the user's own Gmail reputation, so sending stops when too many
 * of the recent emails came back: more than 5% of the last 50.
 */
export const BOUNCE_WINDOW = 50;
const MAX_RATE = 0.05;
/** One stray bounce among a handful of sends is not a pattern. */
const MIN_BOUNCES = 2;

/** `recent` holds the latest sends, newest first. */
export function tooManyBounces(recent: { bounced: boolean }[]): boolean {
  const window = recent.slice(0, BOUNCE_WINDOW);
  const bounced = window.filter((send) => send.bounced).length;
  return bounced >= MIN_BOUNCES && bounced / window.length > MAX_RATE;
}
