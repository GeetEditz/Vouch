"use client";

import { ArrowUpRight, Play } from "lucide-react";

import { useAgentDialog } from "@/components/app/agent-dialog";
import { Button } from "@/components/ui/button";
import type { TodayData } from "@/lib/data/today";

export function MatchRows({ matches }: { matches: TodayData["matches"] }) {
  const agent = useAgentDialog();

  if (!matches.length) {
    return <p className="border-y py-6 text-sm text-muted-foreground">No new matches right now.</p>;
  }

  return (
    <ul className="border-t">
      {matches.map(({ score, jobs: job }) => (
        <li key={job.id} className="flex items-center gap-3 border-b py-2.5">
          <span className="num w-9 shrink-0 text-sm font-medium">
            {score}%<span className="sr-only"> match</span>
          </span>
          <div className="min-w-0 flex-1 text-sm leading-5">
            <p className="truncate font-medium">{job.title}</p>
            <p className="truncate text-muted-foreground">
              {job.companies?.name} · {job.locations.join(", ")}
            </p>
          </div>
          {job.url ? (
            <Button asChild variant="ghost" size="icon-sm">
              <a href={job.url} target="_blank" rel="noopener noreferrer">
                <ArrowUpRight aria-hidden />
                <span className="sr-only">View {job.title}</span>
              </a>
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Run agent on ${job.title}`}
            onClick={() => agent.open(job.url ?? undefined)}
          >
            <Play aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  );
}
