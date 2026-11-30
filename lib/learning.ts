/** Auto-replies wait for approval for a week after Gmail is connected. */
export function learningUntil(connectedAt: string | null | undefined, now: Date = new Date()): string | null {
  if (!connectedAt) return null;
  const ends = Date.parse(connectedAt) + 7 * 86_400_000;
  return ends > now.getTime() ? new Date(ends).toISOString() : null;
}
