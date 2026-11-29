import { formatInTimeZone } from "date-fns-tz";

export function greeting(now: Date, timezone: string): string {
  const hour = Number(formatInTimeZone(now, timezone, "H"));
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

export function formatDateTime(iso: string, timezone: string): string {
  return formatInTimeZone(iso, timezone, "d MMM, HH:mm");
}
