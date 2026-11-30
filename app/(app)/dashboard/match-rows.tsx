"use client";

import { ArrowUpRight } from "lucide-react";

import { RunJobButton, VerifiedLive } from "@/components/app/job-live";
import { Button } from "@/components/ui/button";
import type { TodayData } from "@/lib/data/today";

export function MatchRows({ matches }: { matches: TodayData["matches"] }) {
  if (!matches.length) {
    return <p className="border-y py-6 text-sm text-muted-foreground">No new matches right now.</p>;
  }

  return (
    <ul className="border-t">
      {matches.map((job) => (
        <li key={job.job_id} className="flex items-center gap-3 border-b py-2.5">
          <span className="num w-9 shrink-0 text-sm font-medium">
            {job.score}%<span className="sr-only"> match</span>
          </span>
          <div className="min-w-0 flex-1 text-sm leading-5">
            <p className="truncate font-medium">{job.title}</p>
            <p className="truncate text-muted-foreground">
              {job.company_name} · {job.location_text}
            </p>
            <VerifiedLive at={job.verified_at} />
          </div>
          {job.url ? (
            <Button asChild variant="ghost" size="icon-sm">
              <a href={job.url} target="_blank" rel="noopener noreferrer">
                <ArrowUpRight aria-hidden />
                <span className="sr-only">View {job.title}</span>
              </a>
            </Button>
          ) : null}
          <RunJobButton jobId={job.job_id!} url={job.url} compact={{ label: `Run agent on ${job.title}` }} />
        </li>
      ))}
    </ul>
  );
}
