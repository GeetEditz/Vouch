/**
 * The next time a pg_cron schedule fires. pg_cron reads its five fields in UTC.
 * Covers the forms Vouch uses: *, numbers, lists, ranges and steps.
 */
const FIELDS = [
  { min: 0, max: 59 },
  { min: 0, max: 23 },
  { min: 1, max: 31 },
  { min: 1, max: 12 },
  { min: 0, max: 6 },
] as const;

function expand(part: string, { min, max }: { min: number; max: number }): Set<number> | null {
  const values = new Set<number>();
  for (const item of part.split(",")) {
    const match = /^(\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(item);
    if (!match) return null;
    const step = match[4] ? Number(match[4]) : 1;
    const from = match[1] === "*" ? min : Number(match[2]);
    const to = match[1] === "*" ? max : match[3] !== undefined ? Number(match[3]) : match[4] ? max : from;
    if (step < 1 || from < min || to > max || from > to) return null;
    for (let v = from; v <= to; v += step) values.add(v);
  }
  return values;
}

/** null for a schedule this reader doesn't understand, such as "30 seconds". */
export function nextRun(schedule: string, after: Date): Date | null {
  const parts = schedule.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const sets = parts.map((part, i) => expand(part, FIELDS[i]!));
  if (sets.some((s) => s === null)) return null;
  const [minutes, hours, days, months, weekdays] = sets as Set<number>[];
  const anyDay = parts[2] === "*";
  const anyWeekday = parts[4] === "*";

  const at = new Date(after);
  at.setUTCSeconds(0, 0);
  at.setUTCMinutes(at.getUTCMinutes() + 1);
  // Two months of minutes is plenty for anything Vouch schedules.
  for (let i = 0; i < 60 * 24 * 62; i++) {
    const dayOk =
      anyDay && anyWeekday
        ? true
        : anyDay
          ? weekdays!.has(at.getUTCDay())
          : anyWeekday
            ? days!.has(at.getUTCDate())
            : days!.has(at.getUTCDate()) || weekdays!.has(at.getUTCDay());
    if (months!.has(at.getUTCMonth() + 1) && dayOk && hours!.has(at.getUTCHours()) && minutes!.has(at.getUTCMinutes())) return at;
    at.setUTCMinutes(at.getUTCMinutes() + 1);
  }
  return null;
}
