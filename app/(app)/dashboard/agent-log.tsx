import { formatInTimeZone } from "date-fns-tz";
import { Activity, Mail, Send, Target, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import type { TodayData } from "@/lib/data/today";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  picked: Target,
  people_found: Users,
  sent: Send,
  reply: Mail,
};

function dayLabel(iso: string, timezone: string, now: Date) {
  const day = formatInTimeZone(iso, timezone, "yyyy-MM-dd");
  if (day === formatInTimeZone(now, timezone, "yyyy-MM-dd")) return "Today";
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (day === formatInTimeZone(yesterday, timezone, "yyyy-MM-dd")) return "Yesterday";
  return formatInTimeZone(iso, timezone, "EEEE, d MMM");
}

/** What the agent did, newest first, grouped by day. */
export function AgentLog({ events, timezone }: { events: TodayData["events"]; timezone: string }) {
  if (!events.length) {
    return (
      <EmptyState
        icon={Activity}
        message="The agent hasn’t done anything yet."
        action={
          <Button asChild variant="outline">
            <Link href="/jobs">Browse matched jobs</Link>
          </Button>
        }
      />
    );
  }

  const now = new Date();
  const days = new Map<string, TodayData["events"]>();
  for (const event of events) {
    const label = dayLabel(event.created_at, timezone, now);
    days.set(label, [...(days.get(label) ?? []), event]);
  }

  return (
    <div className="space-y-6">
      {[...days].map(([label, items]) => (
        <section key={label} aria-label={label}>
          <h3 className="mb-1 text-sm font-medium text-muted-foreground">{label}</h3>
          <ol className="border-t">
            {items.map((event) => {
              const Icon = ICONS[event.type] ?? Activity;
              const job = event.runs?.jobs;
              return (
                <li key={event.id} className="grid grid-cols-[3.25rem_1rem_1fr] gap-3 border-b py-2.5">
                  <time dateTime={event.created_at} className="num text-sm leading-5 text-muted-foreground">
                    {formatInTimeZone(event.created_at, timezone, "HH:mm")}
                  </time>
                  <Icon className="mt-0.5 size-4" aria-hidden />
                  <div className="min-w-0 text-sm leading-5">
                    <p className={cn("break-words", event.type === "reply" && "font-semibold")}>
                      {event.message}
                    </p>
                    {job ? (
                      <p className="truncate text-muted-foreground">
                        {job.title} · {job.companies?.name}
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
