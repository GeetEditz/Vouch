"use client";

import { formatDistanceToNowStrict } from "date-fns";
import { ArrowUpRight, Play, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useAgentDialog } from "@/components/app/agent-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { JobRow } from "@/lib/data/jobs";

function experience(job: JobRow) {
  if (job.exp_min === null && job.exp_max === null) return null;
  if (job.exp_max === null) return `${job.exp_min}+ yrs`;
  return `${job.exp_min ?? 0}–${job.exp_max} yrs`;
}

export function JobList({ jobs, runsLeft }: { jobs: JobRow[]; runsLeft: number }) {
  const agent = useAgentDialog();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const selectable = jobs.filter((job) => !job.already_run && !job.is_closed);
  const chosen = selectable.filter((job) => selected.has(job.job_id));
  const allChosen = selectable.length > 0 && chosen.length === selectable.length;

  const toggle = (id: string, on: boolean) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <>
      <div className="flex min-h-11 flex-wrap items-center gap-3 border-b py-1.5 text-sm">
        <Checkbox
          id="select-all-jobs"
          checked={allChosen ? true : chosen.length ? "indeterminate" : false}
          disabled={!selectable.length}
          onCheckedChange={(on) =>
            setSelected(on === true ? new Set(selectable.map((j) => j.job_id)) : new Set())
          }
        />
        <label htmlFor="select-all-jobs">
          {chosen.length ? <span className="num">{chosen.length} selected</span> : "Select all"}
        </label>
        {chosen.length ? (
          <>
            <Button
              size="sm"
              className="ml-auto"
              disabled={chosen.length > runsLeft}
              onClick={() => toast.info("Agent runs aren’t available yet. Nothing was started.")}
            >
              <Play aria-hidden />
              Run agent on selected
            </Button>
            {chosen.length > runsLeft ? (
              <p className="w-full text-right text-destructive-text" role="status">
                You have <span className="num">{runsLeft}</span> runs left today.
              </p>
            ) : null}
          </>
        ) : null}
      </div>

      <ul>
        {jobs.map((job) => {
          const matched = new Set(job.matched_skills);
          const years = experience(job);
          const reason = job.is_closed
            ? "This job is closed"
            : job.already_run
            ? "You’ve already run this job"
            : runsLeft <= 0
              ? "No runs left today"
              : null;
          return (
            <li key={job.job_id} className="flex flex-wrap items-start gap-x-3 gap-y-2 border-b py-4">
              <Checkbox
                className="mt-1"
                aria-label={`Select ${job.title} at ${job.company_name}`}
                disabled={job.already_run || job.is_closed}
                checked={selected.has(job.job_id)}
                onCheckedChange={(on) => toggle(job.job_id, on === true)}
              />
              <span className="num w-11 shrink-0 text-base font-semibold">
                {job.score}%<span className="sr-only"> match</span>
              </span>
              <div className="min-w-0 flex-1 basis-56">
                <h2 className="font-semibold break-words">{job.title}</h2>
                {job.is_closed ? (
                  <Badge variant="outline" className="my-1 gap-1 border-field">
                    <TriangleAlert className="size-3" aria-hidden />
                    Closed
                  </Badge>
                ) : null}
                <p className="text-sm break-words">
                  {job.company_name} · {job.location_text}
                  {job.remote ? " · Remote" : ""}
                  {years ? <span className="num whitespace-nowrap"> · {years}</span> : null}
                  {job.posted_at ? (
                    <time
                      dateTime={job.posted_at}
                      className="num whitespace-nowrap text-muted-foreground"
                      suppressHydrationWarning
                    >
                      {" · "}
                      {formatDistanceToNowStrict(new Date(job.posted_at), { addSuffix: true })}
                    </time>
                  ) : null}
                </p>
                <ul aria-label="Skills" className="mt-2 flex flex-wrap gap-1">
                  {job.skills.map((skill) => (
                    <li key={skill}>
                      <Badge variant={matched.has(skill) ? "default" : "outline"}>
                        {skill}
                        {matched.has(skill) ? <span className="sr-only"> (matched)</span> : null}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="ml-auto flex gap-2">
                {job.url ? (
                  <Button asChild variant="outline" size="sm">
                    <a href={job.url} target="_blank" rel="noopener noreferrer">
                      View job
                      <ArrowUpRight aria-hidden />
                    </a>
                  </Button>
                ) : null}
                {reason ? (
                  <Tooltip>
                    {/* The wrapper stays focusable so the reason can be read. */}
                    <TooltipTrigger asChild>
                      <span tabIndex={0} className="rounded-lg">
                        <Button size="sm" variant={job.already_run ? "outline" : "default"} disabled>
                          {job.already_run ? "Already run" : "Run agent"}
                        </Button>
                        <span className="sr-only">{reason}</span>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{reason}</TooltipContent>
                  </Tooltip>
                ) : (
                  <Button size="sm" onClick={() => agent.open(job.url ?? undefined)}>
                    Run agent
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
